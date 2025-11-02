import { getUserFromRequest, supabaseServiceRole } from "../_shared/client.ts";
import {
  generateSessionSummaryEmbedding,
  generateStudentEvaluationEmbedding,
} from "../_shared/embedding.ts";

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;

function assertUuid(value: unknown, field: string): asserts value is string {
  if (typeof value !== "string" || !UUID_REGEX.test(value)) {
    throw new Error(`${field} doit être un UUID valide`);
  }
}

async function ensureSessionOwnership(sessionId: string, userId: string) {
  const { data, error } = await supabaseServiceRole
    .from("live_sessions")
    .select("id, user_id, class_id")
    .eq("id", sessionId)
    .single();

  if (error || !data) {
    throw new Error("Session introuvable");
  }

  if (data.user_id !== userId) {
    throw new Error("Accès non autorisé à cette session");
  }

  return data;
}

type EvaluationPayload = {
  student_id: string;
  performance_score?: number;
  technical_skills?: Record<string, number>;
  physical_skills?: Record<string, number>;
  attitude_score?: number;
  evaluation_text: string;
  key_observations?: string[];
};

async function upsertEvaluations(
  userId: string,
  classId: string,
  sessionId: string,
  evaluations: EvaluationPayload[] | undefined,
) {
  if (!evaluations || evaluations.length === 0) {
    return [];
  }

  const payload = evaluations.map((evaluation) => {
    assertUuid(evaluation.student_id, "student_id");

    return {
      session_id: sessionId,
      student_id: evaluation.student_id,
      user_id: userId,
      performance_score: evaluation.performance_score ?? null,
      technical_skills: evaluation.technical_skills ?? null,
      physical_skills: evaluation.physical_skills ?? null,
      attitude_score: evaluation.attitude_score ?? null,
      evaluation_text: evaluation.evaluation_text,
      key_observations: evaluation.key_observations ?? [],
    };
  });

  const { data, error } = await supabaseServiceRole
    .from("student_evaluations")
    .insert(payload)
    .select("id, student_id, evaluation_text, performance_score");

  if (error) {
    throw new Error(`Impossible d'enregistrer les évaluations: ${error.message}`);
  }

  await Promise.all(
    data.map((row: { student_id: string; evaluation_text: string; performance_score: number | null }) =>
      generateStudentEvaluationEmbedding(userId, classId, row.student_id, sessionId, row.evaluation_text, {
        performance_score: row.performance_score ?? undefined,
      })
    ),
  );

  return data;
}

async function appendTranscript(sessionId: string, transcriptAppend?: string) {
  if (!transcriptAppend) return;

  const { data, error } = await supabaseServiceRole
    .from("live_sessions")
    .select("session_transcript")
    .eq("id", sessionId)
    .single();

  if (error || !data) {
    throw new Error("Impossible de lire la session");
  }

  const newTranscript = `${data.session_transcript ?? ""}\n${transcriptAppend}`.trim();

  const { error: updateError } = await supabaseServiceRole
    .from("live_sessions")
    .update({ session_transcript: newTranscript })
    .eq("id", sessionId);

  if (updateError) {
    throw new Error(`Impossible d'actualiser la transcription: ${updateError.message}`);
  }
}

async function handleSessionSummaryEmbedding(
  userId: string,
  classId: string,
  sessionId: string,
  summary?: string,
) {
  if (!summary?.trim()) {
    return;
  }

  await generateSessionSummaryEmbedding(userId, classId, sessionId, summary, {
    type: "session_summary",
  });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  try {
    const user = await getUserFromRequest(request);
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const body = await request.json();

    assertUuid(body.session_id, "session_id");
    assertUuid(body.class_id, "class_id");

    const sessionRecord = await ensureSessionOwnership(body.session_id, user.id);

    const transcriptAppend = typeof body.transcript_append === "string" ? body.transcript_append : undefined;
    const autoNotes = typeof body.auto_generated_notes === "object" ? body.auto_generated_notes : undefined;
    const sessionSummary = typeof body.session_summary === "string" ? body.session_summary : undefined;

    await appendTranscript(body.session_id, transcriptAppend);

    if (autoNotes || sessionSummary) {
      const { error } = await supabaseServiceRole
        .from("live_sessions")
        .update({
          auto_generated_notes: autoNotes ?? null,
          session_summary: sessionSummary ?? null,
        })
        .eq("id", body.session_id);

      if (error) {
        throw new Error(`Impossible de mettre à jour la session: ${error.message}`);
      }
    }

    if (sessionSummary) {
      await handleSessionSummaryEmbedding(user.id, sessionRecord.class_id, body.session_id, sessionSummary);
    }

    const evaluations = Array.isArray(body.student_evaluations) ? body.student_evaluations : undefined;
    const savedEvaluations = await upsertEvaluations(user.id, sessionRecord.class_id, body.session_id, evaluations);

    return new Response(JSON.stringify({
      success: true,
      evaluations: savedEvaluations,
    }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("note-processor error", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), { status: 400 });
  }
}
