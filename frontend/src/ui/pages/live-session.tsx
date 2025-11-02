import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";

import { useAuthContext } from "../../providers/auth-provider";
import { useClasses } from "../../hooks/use-classes";
import { useGeminiLive } from "../../hooks/use-gemini-live";
import { useSessions, useUpdateSession } from "../../hooks/use-sessions";
import { useStudents } from "../../hooks/use-students";
import { useSupabase } from "../../providers/supabase-provider";
import { Button } from "../components/button";
import { Card, CardDescription, CardHeader, CardTitle } from "../components/card";
import { PageHeader } from "../components/page-header";

function formatTimestamp(iso: string) {
  const date = new Date(iso);
  return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
}

export function LiveSessionPage() {
  const { user } = useAuthContext();
  const supabase = useSupabase();
  const navigate = useNavigate();
  const location = useLocation();
  const { sessionId } = useParams<{ sessionId?: string }>();
  const [selectedClassId, setSelectedClassId] = useState<string | null>(() => (sessionId ? null : (location.state as { class_id?: string })?.class_id ?? null));
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [messageInput, setMessageInput] = useState("");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const [isRecording, setIsRecording] = useState(false);

  const { data: classes = [] } = useClasses();
  const { data: sessions = [] } = useSessions();
  const updateSession = useUpdateSession();

  const classIdForStudents = selectedClassId ?? sessions.find((session) => session.id === (sessionId ?? activeSessionId))?.class_id ?? null;
  const { data: students = [], isLoading: studentsLoading } = useStudents(classIdForStudents ?? undefined);

  const {
    status,
    error,
    messages,
    notebookEntries,
    sessionId: activeSessionId,
    startSession,
    sendText,
    sendBinary,
    closeSocket,
  } = useGeminiLive();

  const activeSession = useMemo(() => sessions.find((session) => session.id === (sessionId ?? activeSessionId)) ?? null, [sessions, sessionId, activeSessionId]);

  const selectedClass = useMemo(() => classes.find((classe) => classe.id === (selectedClassId ?? activeSession?.class_id ?? "")) ?? null, [classes, selectedClassId, activeSession?.class_id]);

  useEffect(() => {
    if (!classIdForStudents) {
      setSelectedStudentIds([]);
    }
  }, [classIdForStudents]);

  useEffect(() => {
    const stored = (activeSession?.metadata as { selected_student_ids?: string[] } | null)?.selected_student_ids;
    if (stored && stored.length > 0) {
      setSelectedStudentIds(stored);
    }
  }, [activeSession?.metadata]);

  const handleToggleStudent = (studentId: string) => {
    setSelectedStudentIds((prev) => (prev.includes(studentId) ? prev.filter((id) => id !== studentId) : [...prev, studentId]));
  };

  const persistEvaluations = async (currentSessionId: string) => {
    if (!user || selectedStudentIds.length === 0) {
      return;
    }

    const notebookText = notebookEntries.map((entry) => `${entry.role === "assistant" ? "Gemini" : "Prof"}: ${entry.content}`).join("\n\n");

    const { error: evaluationError } = await supabase.from("student_evaluations").upsert(
      selectedStudentIds.map((studentId) => ({
        session_id: currentSessionId,
        student_id: studentId,
        user_id: user.id,
        evaluation_text: notebookText || null,
        key_observations: null,
        performance_score: null,
        technical_skills: null,
        physical_skills: null,
        attitude_score: null,
      })),
      { onConflict: "session_id,student_id" },
    );

    if (evaluationError) {
      throw evaluationError;
    }
  };

  const handleStartSession = async () => {
    if (!selectedClassId && !activeSession) {
      alert("Sélectionnez une classe avant de démarrer.");
      return;
    }

    try {
      const response = await startSession({
        session_id: sessionId,
        class_id: selectedClassId ?? activeSession?.class_id ?? "",
        student_ids: selectedStudentIds,
      });

      await updateSession.mutateAsync({
        id: response.session_id,
        metadata: {
          ...(activeSession?.metadata ?? {}),
          selected_student_ids: selectedStudentIds,
        },
      });

      if (sessionId !== response.session_id) {
        navigate(`/sessions/${response.session_id}`, { replace: true });
      }
    } catch (err) {
      console.error("Start session error", err);
      alert("Impossible de démarrer la session.");
    }
  };

  const handleStopSession = async () => {
    closeSocket();
    if (!activeSessionId && !sessionId) {
      return;
    }

    const id = activeSessionId ?? sessionId;
    if (!id) return;
    const notebookText = notebookEntries.map((entry) => `${entry.role === "assistant" ? "Gemini" : "Prof"}: ${entry.content}`).join("\n\n");

    await updateSession.mutateAsync({
      id,
      end_time: new Date().toISOString(),
      session_transcript: notebookText ? notebookText : null,
      metadata: {
        ...(activeSession?.metadata ?? {}),
        selected_student_ids: selectedStudentIds,
      },
      session_summary: notebookEntries.slice(-3).map((entry) => entry.content).join(" ") || null,
    });

    try {
      await persistEvaluations(id);
    } catch (persistError) {
      console.error("Persist evaluations error", persistError);
    }
  };

  const handleSubmitMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const content = messageInput.trim();
    if (!content) return;
    setMessageInput("");
    await sendText(content);
  };

  const handleStartRecording = async () => {
    if (isRecording) return;
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(mediaStream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) {
          const success = sendBinary(event.data);
          if (!success) {
            console.warn("Socket fermé: impossible d'envoyer l'audio");
          }
        }
      });

      mediaRecorder.start(500);
      setIsRecording(true);
    } catch (err) {
      console.error("Microphone access error", err);
      alert("Impossible d'accéder au micro.");
    }
  };

  const handleStopRecording = () => {
    const recorder = mediaRecorderRef.current;
    if (!recorder) return;
    recorder.stop();
    recorder.stream.getTracks().forEach((track) => track.stop());
    mediaRecorderRef.current = null;
    setIsRecording(false);
  };

  if (!user) {
    return null;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Session Gemini Live"
        description="Analysez vos séances en direct : lancez le streaming audio et capturez vos observations pour générer des notes intelligentes."
        actions={
          <div className="flex gap-2">
            {status === "connected" ? (
              <Button variant="secondary" onClick={handleStopSession}>
                Arrêter la session
              </Button>
            ) : (
              <Button onClick={handleStartSession} disabled={status === "connecting" || !selectedClassId && !activeSession}>
                {status === "connecting" ? "Connexion…" : "Démarrer la session"}
              </Button>
            )}
            {isRecording ? (
              <Button variant="ghost" onClick={handleStopRecording}>
                Stop Audio
              </Button>
            ) : (
              <Button variant="ghost" onClick={handleStartRecording}>
                Activer micro
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr,0.9fr]">
        <Card className="space-y-4">
          <CardHeader className="items-start">
            <div>
              <CardTitle>Contexte de la séance</CardTitle>
              <CardDescription>Choisissez la classe et les élèves à suivre pour optimiser le prompt Gemini.</CardDescription>
            </div>
          </CardHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Classe</label>
              <select
                value={selectedClassId ?? activeSession?.class_id ?? ""}
                onChange={(event) => setSelectedClassId(event.target.value || null)}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
                disabled={!!activeSession}
              >
                <option value="">Sélectionner une classe…</option>
                {classes.map((classe) => (
                  <option key={classe.id} value={classe.id}>
                    {classe.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700">Élèves suivis</label>
              {classIdForStudents ? (
                studentsLoading ? (
                  <p className="text-sm text-gray-500">Chargement des élèves…</p>
                ) : students.length === 0 ? (
                  <p className="rounded-md border border-dashed border-gray-300 p-4 text-sm text-gray-500">
                    Aucun élève enregistré pour cette classe.
                  </p>
                ) : (
                  <ul className="rounded-md border border-gray-200 p-3 text-sm text-gray-700">
                    {students.map((student) => {
                      const isChecked = selectedStudentIds.includes(student.id);
                      return (
                        <li key={student.id} className="flex items-center justify-between gap-2 border-b border-gray-100 py-2 last:border-b-0">
                          <label className="flex flex-1 items-center gap-3">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleStudent(student.id)}
                              className="h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                            />
                            <span className="flex-1">
                              <span className="font-medium text-gray-900">{student.first_name} {student.last_name}</span>
                              <span className="block text-xs text-gray-500">{student.sport_level ?? "Niveau inconnu"}</span>
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                )
              ) : (
                <div className="rounded-md border border-dashed border-gray-300 p-4 text-sm text-gray-500">
                  Sélectionnez une classe pour choisir les élèves suivis.
                </div>
              )}
            </div>

            {activeSession ? (
              <div className="rounded-md bg-primary-50 p-4 text-sm">
                <p className="font-medium text-primary-700">Session en cours</p>
                <p>ID : {activeSession.id}</p>
                {activeSession.start_time ? <p>Début : {formatTimestamp(activeSession.start_time)}</p> : null}
              </div>
            ) : null}

            {error ? <p className="text-sm text-red-600">{error}</p> : null}
          </div>
        </Card>

        <Card className="flex flex-col">
          <CardHeader className="items-start">
            <div>
              <CardTitle>Notebook temps réel</CardTitle>
              <CardDescription>Historique des messages échangés avec Gemini et vos saisies.</CardDescription>
            </div>
          </CardHeader>
          <div className="flex-1 space-y-4 overflow-y-auto rounded-md bg-gray-50 p-4">
            {notebookEntries.length === 0 ? (
              <p className="text-sm text-gray-500">Aucun message pour l’instant. Démarrez la session ou envoyez une observation.</p>
            ) : (
              <ul className="space-y-3">
                {notebookEntries.map((message, index) => (
                  <li key={`${message.timestamp}-${index}`} className="rounded-md bg-white p-3 shadow-sm">
                    <div className="flex items-center justify-between text-xs text-gray-500">
                      <span className="font-medium text-primary-600">{message.role === "assistant" ? "Gemini" : "Vous"}</span>
                      <span>{formatTimestamp(message.timestamp)}</span>
                    </div>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-gray-800">{message.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <form onSubmit={handleSubmitMessage} className="mt-4 space-y-3">
            <textarea
              value={messageInput}
              onChange={(event) => setMessageInput(event.target.value)}
              placeholder="Décrivez vos observations, questions ou consignes pour Gemini…"
              rows={3}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-200"
            />
            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-500">Session : {activeSessionId ?? sessionId ?? "non démarrée"}</span>
              <Button type="submit" disabled={status !== "connected"}>Envoyer</Button>
            </div>
          </form>
        </Card>
      </div>

      <Card className="space-y-4">
        <CardHeader className="items-start">
          <div>
            <CardTitle>Transcription brève</CardTitle>
            <CardDescription>Redaction automatique prévue après intégration du notebook dans Supabase.</CardDescription>
          </div>
        </CardHeader>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-md border border-gray-200 p-4 text-sm text-gray-600">
            <p className="font-semibold text-gray-900">Résumé de session (coming soon)</p>
            <p className="mt-2">
              Une fois la sauvegarde en place, les résumés générés seront affichés ici pour faciliter le suivi pédagogique et
              l’export.
            </p>
          </div>
          <div className="rounded-md border border-gray-200 p-4 text-sm text-gray-600">
            <p className="font-semibold text-gray-900">Observations clés</p>
            <p className="mt-2">
              Les extraits importants et évaluations individuelles seront stockés dans Supabase et synchronisés avec les
              exports.
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
