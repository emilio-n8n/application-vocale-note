import { getUserFromRequest, supabaseServiceRole } from "../_shared/client.ts";
import { upsertEmbedding } from "../_shared/embedding.ts";

const UUID_REGEX =
  /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-5][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$/;

type IngestDocument = {
  document_type: string;
  content: string;
  class_id?: string;
  student_id?: string;
  session_id?: string;
  metadata?: Record<string, unknown>;
};

type IngestPayload = {
  documents: IngestDocument[];
  replaceExisting?: boolean;
};

function assertUuid(value: string | undefined, field: string) {
  if (!value) return;
  if (!UUID_REGEX.test(value)) {
    throw new Error(`${field} doit être un UUID valide`);
  }
}

async function ensureClassOwnership(classId: string, userId: string) {
  const cacheKey = `class:${classId}`;
  if (ownershipCache.has(cacheKey)) {
    return ownershipCache.get(cacheKey);
  }

  const { data, error } = await supabaseServiceRole
    .from("classes")
    .select("id")
    .eq("id", classId)
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    throw new Error("Classe introuvable ou non autorisée");
  }

  ownershipCache.set(cacheKey, true);
}

async function ensureStudentOwnership(studentId: string, userId: string) {
  const cacheKey = `student:${studentId}`;
  if (ownershipCache.has(cacheKey)) {
    return ownershipCache.get(cacheKey);
  }

  const { data, error } = await supabaseServiceRole
    .from("students")
    .select("id, class_id")
    .eq("id", studentId)
    .single();

  if (error || !data) {
    throw new Error("Élève introuvable");
  }

  await ensureClassOwnership(data.class_id, userId);
  ownershipCache.set(cacheKey, true);
}

async function ensureSessionOwnership(sessionId: string, userId: string) {
  const cacheKey = `session:${sessionId}`;
  if (ownershipCache.has(cacheKey)) {
    return ownershipCache.get(cacheKey);
  }

  const { data, error } = await supabaseServiceRole
    .from("live_sessions")
    .select("id, class_id")
    .eq("id", sessionId)
    .eq("user_id", userId)
    .single();

  if (error || !data) {
    throw new Error("Session introuvable ou non autorisée");
  }

  ownershipCache.set(cacheKey, true);
  ownershipCache.set(`class:${data.class_id}`, true);
}

const ownershipCache = new Map<string, boolean>();

function parsePayload(body: unknown): IngestPayload {
  if (!body || typeof body !== "object") {
    throw new Error("Payload JSON invalide");
  }

  const payload = body as Record<string, unknown>;
  const documents = payload.documents;

  if (!Array.isArray(documents) || documents.length === 0) {
    throw new Error("documents doit être un tableau non vide");
  }

  if (documents.length > 50) {
    throw new Error("Maximum 50 documents par requête");
  }

  const replaceExisting = payload.replaceExisting === true;

  const sanitizedDocs: IngestDocument[] = documents.map((doc, index) => {
    if (!doc || typeof doc !== "object") {
      throw new Error(`Document ${index} invalide`);
    }

    const { document_type, content, class_id, student_id, session_id, metadata } = doc as Record<string, unknown>;

    if (typeof document_type !== "string" || !document_type.trim()) {
      throw new Error(`document_type manquant pour le document ${index}`);
    }

    if (typeof content !== "string" || !content.trim()) {
      throw new Error(`content manquant pour le document ${index}`);
    }

    assertUuid(typeof class_id === "string" ? class_id : undefined, "class_id");
    assertUuid(typeof student_id === "string" ? student_id : undefined, "student_id");
    assertUuid(typeof session_id === "string" ? session_id : undefined, "session_id");

    if (metadata && typeof metadata !== "object") {
      throw new Error(`metadata doit être un objet JSON pour le document ${index}`);
    }

    return {
      document_type,
      content,
      class_id: typeof class_id === "string" ? class_id : undefined,
      student_id: typeof student_id === "string" ? student_id : undefined,
      session_id: typeof session_id === "string" ? session_id : undefined,
      metadata: metadata && typeof metadata === "object" ? metadata as Record<string, unknown> : undefined,
    };
  });

  return {
    documents: sanitizedDocs,
    replaceExisting,
  };
}

async function processDocument(userId: string, doc: IngestDocument, replaceExisting: boolean) {
  if (doc.class_id) {
    await ensureClassOwnership(doc.class_id, userId);
  }

  if (doc.student_id) {
    await ensureStudentOwnership(doc.student_id, userId);
  }

  if (doc.session_id) {
    await ensureSessionOwnership(doc.session_id, userId);
  }

  if (replaceExisting) {
    const match: Record<string, string | null> = {
      user_id: userId,
      document_type: doc.document_type,
      class_id: doc.class_id ?? null,
      student_id: doc.student_id ?? null,
      session_id: doc.session_id ?? null,
    };

    const { error } = await supabaseServiceRole
      .from("embeddings")
      .delete()
      .match(match);

    if (error) {
      console.warn("Impossible de supprimer les embeddings existants", error);
    }
  }

  await upsertEmbedding({
    user_id: userId,
    document_type: doc.document_type,
    class_id: doc.class_id,
    student_id: doc.student_id,
    session_id: doc.session_id,
    content: doc.content,
    metadata: doc.metadata,
  });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
  }

  try {
    ownershipCache.clear();
    const user = await getUserFromRequest(request);
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const payload = parsePayload(await request.json());

    let processed = 0;
    for (const doc of payload.documents) {
      await processDocument(user.id, doc, payload.replaceExisting ?? false);
      processed += 1;
    }

    return new Response(JSON.stringify({ success: true, processed }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error) {
    console.error("embedding-ingest error", error);
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), { status: 400 });
  }
}
