import { supabaseServiceRole } from "./client.ts";

export type ContextPayload = {
  class_id: string;
  student_ids?: string[];
  session_type?: string;
  max_documents: number;
  match_threshold: number;
  query_embedding?: number[];
};

export type ContextStudent = {
  id: string;
  name: string;
  level: string;
  strengths: string[];
  weaknesses: string[];
  personality_summary: string;
  performance_summary: string;
  recentProfile: string;
  recentEvaluations: string[];
};

export type ContextClass = {
  id: string;
  name: string;
  level: string;
  sport: string;
  academic_year: string;
  recentSessions: {
    id: string;
    date: string | null;
    sport: string | null;
    activity_type: string | null;
    summary: string | null;
  }[];
  documents: string[];
};

export type ContextDocument = {
  id: string;
  content: string;
  metadata: Record<string, unknown> | null;
  similarity: number;
};

export type ContextResponse = {
  prompt: string;
  context: {
    classe: ContextClass;
    students: ContextStudent[];
    recentSessions: {
      id: string;
      class_id: string;
      session_summary: string | null;
      session_date: string | null;
      sport: string | null;
      activity_type: string | null;
    }[];
    metadata: {
      retrievalTimestamp: string;
      totalRelevantDocs: number;
      strategy: "rag";
    };
  };
  documents: ContextDocument[];
};

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;

function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_REGEX.test(value);
}

export function validateContextPayload(body: unknown): ContextPayload {
  if (!body || typeof body !== "object") {
    throw new Error("Invalid JSON payload");
  }

  const {
    class_id,
    student_ids,
    session_type,
    max_documents,
    match_threshold,
    query_embedding,
  } = body as Record<string, unknown>;

  if (!isUuid(class_id)) {
    throw new Error("class_id doit être un UUID valide");
  }

  let parsedStudentIds: string[] | undefined;
  if (Array.isArray(student_ids)) {
    parsedStudentIds = student_ids.map((id) => {
      if (!isUuid(id)) {
        throw new Error("student_ids doit contenir uniquement des UUID valides");
      }
      return id;
    });
  }

  let parsedSessionType: string | undefined;
  if (session_type !== undefined) {
    if (typeof session_type !== "string") {
      throw new Error("session_type doit être une chaîne");
    }
    parsedSessionType = session_type;
  }

  const parsedMaxDocuments = typeof max_documents === "number"
    ? Math.min(Math.max(Math.floor(max_documents), 1), 50)
    : 15;

  const parsedThreshold = typeof match_threshold === "number"
    ? Math.min(Math.max(match_threshold, 0), 1)
    : 0.55;

  let parsedQueryEmbedding: number[] | undefined;
  if (Array.isArray(query_embedding) && query_embedding.length > 0) {
    parsedQueryEmbedding = query_embedding.map((value) => {
      if (typeof value !== "number") {
        throw new Error("query_embedding doit être un tableau de nombres");
      }
      return value;
    });
  }

  return {
    class_id,
    student_ids: parsedStudentIds,
    session_type: parsedSessionType,
    max_documents: parsedMaxDocuments,
    match_threshold: parsedThreshold,
    query_embedding: parsedQueryEmbedding,
  };
}

async function fetchClass(classId: string) {
  const { data, error } = await supabaseServiceRole
    .from("classes")
    .select("*")
    .eq("id", classId)
    .single();

  if (error || !data) {
    throw new Error("Classe introuvable");
  }

  return data as {
    id: string;
    user_id: string;
    name: string;
    level: string | null;
    sport: string | null;
    academic_year: string | null;
  };
}

async function fetchStudents(classId: string, studentIds?: string[]) {
  let query = supabaseServiceRole
    .from("students")
    .select("*")
    .eq("class_id", classId)
    .order("last_name", { ascending: true });

  if (studentIds && studentIds.length > 0) {
    query = query.in("id", studentIds);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(`Impossible de récupérer les élèves: ${error.message}`);
  }

  return (data ?? []) as {
    id: string;
    class_id: string;
    user_id: string;
    first_name: string;
    last_name: string;
    sport_level: string | null;
    strengths: string[] | null;
    weaknesses: string[] | null;
    personality_summary: string | null;
    performance_summary: string | null;
  }[];
}

async function fetchRecentSessions(classId: string, limit: number) {
  const { data, error } = await supabaseServiceRole
    .from("live_sessions")
    .select("id, class_id, session_summary, session_date, sport, activity_type")
    .eq("class_id", classId)
    .order("session_date", { ascending: false })
    .limit(Math.min(5, limit));

  if (error) {
    throw new Error(`Impossible de récupérer les séances récentes: ${error.message}`);
  }

  return (data ?? []) as {
    id: string;
    class_id: string;
    session_summary: string | null;
    session_date: string | null;
    sport: string | null;
    activity_type: string | null;
  }[];
}

async function fetchEmbeddingDocuments(
  userId: string,
  classId: string,
  studentIds: string[] | undefined,
  matchCount: number,
  matchThreshold: number,
  queryEmbedding?: number[],
) {
  const vector = queryEmbedding && queryEmbedding.length === 1536
    ? queryEmbedding
    : Array(1536).fill(0);

  const { data, error } = await supabaseServiceRole.rpc("match_embeddings", {
    query_embedding: vector,
    match_threshold: matchThreshold,
    match_count: matchCount,
    filter_user_id: userId,
    filter_class_id: classId,
    filter_student_ids: studentIds && studentIds.length > 0 ? studentIds : null,
  });

  if (error) {
    console.error("match_embeddings error", error);
    return [];
  }

  return (data ?? []) as ContextDocument[];
}

function buildStudentContext(student: {
  id: string;
  first_name: string;
  last_name: string;
  sport_level: string | null;
  strengths: string[] | null;
  weaknesses: string[] | null;
  personality_summary: string | null;
  performance_summary: string | null;
}, documents: ContextDocument[]): ContextStudent {
  const relatedDocs = documents.filter((doc) => doc.metadata?.student_id === student.id);

  const evaluations = relatedDocs
    .filter((doc) => doc.metadata?.document_type === "evaluation")
    .slice(0, 3)
    .map((doc) => doc.content);

  const profile = relatedDocs.find((doc) => doc.metadata?.document_type === "student_profile");

  return {
    id: student.id,
    name: `${student.first_name} ${student.last_name}`,
    level: student.sport_level ?? "",
    strengths: student.strengths ?? [],
    weaknesses: student.weaknesses ?? [],
    personality_summary: student.personality_summary ?? "",
    performance_summary: student.performance_summary ?? "",
    recentProfile: profile?.content ?? "",
    recentEvaluations: evaluations,
  };
}

function buildClassContext(
  classe: {
    id: string;
    name: string;
    level: string | null;
    sport: string | null;
    academic_year: string | null;
  },
  recentSessions: {
    id: string;
    class_id: string;
    session_summary: string | null;
    session_date: string | null;
    sport: string | null;
    activity_type: string | null;
  }[],
  documents: ContextDocument[],
): ContextClass {
  const sessionDocs = documents
    .filter((doc) => doc.metadata?.document_type === "session_summary")
    .slice(0, 3)
    .map((doc) => doc.content);

  return {
    id: classe.id,
    name: classe.name,
    level: classe.level ?? "",
    sport: classe.sport ?? "",
    academic_year: classe.academic_year ?? "",
    recentSessions: recentSessions.map((session) => ({
      id: session.id,
      date: session.session_date,
      sport: session.sport,
      activity_type: session.activity_type,
      summary: session.session_summary,
    })),
    documents: sessionDocs,
  };
}

export function buildPrompt(classe: ContextClass, students: ContextStudent[]) {
  const studentSections = students.map((student) => `### ${student.name}
Niveau: ${student.level}
Forces: ${(student.strengths ?? []).join(", ")}
Faiblesses: ${(student.weaknesses ?? []).join(", ")}
Profil récent: ${student.recentProfile || student.personality_summary}
Dernières évaluations:
${(student.recentEvaluations ?? []).map((evalText, index) => `${index + 1}. ${evalText}`).join("\n")}
`).join("\n\n");

  const recentSessionsSection = classe.recentSessions.map((session, index) => `Séance ${index + 1} - ${session.date ?? ""}
Sport: ${session.sport ?? ""}
Activité: ${session.activity_type ?? ""}
Résumé: ${session.summary ?? ""}
`).join("\n");

  return `Tu es l'assistant IA d'une professeure d'éducation physique et sportive. Utilise les informations suivantes pour contextualiser la séance en temps réel avec Gemini Live.

## Contexte général
Classe: ${classe.name}
Niveau: ${classe.level}
Sport principal: ${classe.sport}
Année scolaire: ${classe.academic_year}

## Élèves concernés
${studentSections}

## Historique récent des séances
${recentSessionsSection}

Ta mission:
1. Écouter la professeure et générer des commentaires sportifs structurés.
2. Comparer avec l'historique et mettre en avant les progrès ou difficultés.
3. Suggérer des conseils personnalisés.
4. Conserver un ton professionnel et encourageant.
`;
}

export async function buildContextResponse(userId: string, payload: ContextPayload): Promise<ContextResponse> {
  const classeRecord = await fetchClass(payload.class_id);
  if (classeRecord.user_id !== userId) {
    throw new Error("Classe non autorisée");
  }

  const students = await fetchStudents(payload.class_id, payload.student_ids);
  const recentSessions = await fetchRecentSessions(payload.class_id, payload.max_documents);
  const documents = await fetchEmbeddingDocuments(
    userId,
    payload.class_id,
    payload.student_ids,
    payload.max_documents,
    payload.match_threshold,
    payload.query_embedding,
  );

  const studentsContext = students.map((student) => buildStudentContext(student, documents));
  const classContext = buildClassContext(classeRecord, recentSessions, documents);

  return {
    prompt: buildPrompt(classContext, studentsContext),
    context: {
      classe: classContext,
      students: studentsContext,
      recentSessions,
      metadata: {
        retrievalTimestamp: new Date().toISOString(),
        totalRelevantDocs: documents.length,
        strategy: "rag",
      },
    },
    documents,
  };
}
