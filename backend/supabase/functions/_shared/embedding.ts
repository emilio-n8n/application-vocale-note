import { supabaseServiceRole } from "./client.ts";

type DenoEnv = {
  get: (key: string) => string | undefined;
};

const denoEnv: DenoEnv | undefined = (globalThis as { Deno?: { env: DenoEnv } }).Deno?.env;

const GEMINI_API_KEY = denoEnv?.get("GEMINI_API_KEY");
const GEMINI_EMBEDDING_MODEL = denoEnv?.get("GEMINI_EMBEDDING_MODEL") ?? "models/text-embedding-004";
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta";

if (!GEMINI_API_KEY) {
  console.warn("GEMINI_API_KEY is not defined. Embedding generation will fail until it's provided.");
}

async function requestEmbedding(text: string): Promise<number[]> {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY manquant pour générer des embeddings");
  }

  const response = await fetch(
    `${GEMINI_API_URL}/${GEMINI_EMBEDDING_MODEL}:embedContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: GEMINI_EMBEDDING_MODEL,
        content: {
          parts: [
            {
              text,
            },
          ],
        },
      }),
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(`Erreur API Gemini embeddings: ${response.status} ${JSON.stringify(error)}`);
  }

  const payload = await response.json();
  const values: number[] | undefined = payload.embedding?.values;
  if (!values || values.length !== 1536) {
    throw new Error("Réponse d'embedding invalide: valeurs manquantes ou dimensions incorrectes");
  }

  return values;
}

export type EmbeddingRecord = {
  user_id: string;
  document_type: string;
  class_id?: string;
  student_id?: string;
  session_id?: string;
  content: string;
  metadata?: Record<string, unknown>;
};

export async function upsertEmbedding(record: EmbeddingRecord) {
  const embedding = await requestEmbedding(record.content);

  const { error } = await supabaseServiceRole.from("embeddings").insert({
    user_id: record.user_id,
    document_type: record.document_type,
    class_id: record.class_id ?? null,
    student_id: record.student_id ?? null,
    session_id: record.session_id ?? null,
    content: record.content,
    metadata: record.metadata ?? null,
    embedding,
  });

  if (error) {
    throw new Error(`Impossible d'enregistrer l'embedding: ${error.message}`);
  }
}

export async function generateSessionSummaryEmbedding(
  userId: string,
  classId: string,
  sessionId: string,
  summary: string,
  metadata: Record<string, unknown> = {},
) {
  await upsertEmbedding({
    user_id: userId,
    document_type: "session_summary",
    class_id: classId,
    session_id: sessionId,
    content: summary,
    metadata,
  });
}

export async function generateStudentProfileEmbedding(
  userId: string,
  classId: string,
  studentId: string,
  profile: string,
  metadata: Record<string, unknown> = {},
) {
  await upsertEmbedding({
    user_id: userId,
    document_type: "student_profile",
    class_id: classId,
    student_id: studentId,
    content: profile,
    metadata,
  });
}

export async function generateStudentEvaluationEmbedding(
  userId: string,
  classId: string,
  studentId: string,
  sessionId: string,
  evaluation: string,
  metadata: Record<string, unknown> = {},
) {
  await upsertEmbedding({
    user_id: userId,
    document_type: "evaluation",
    class_id: classId,
    student_id: studentId,
    session_id: sessionId,
    content: evaluation,
    metadata,
  });
}
