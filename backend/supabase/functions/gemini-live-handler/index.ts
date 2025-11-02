import { getUserFromRequest, supabaseServiceRole } from "../_shared/client.ts";
import { buildContextResponse, validateContextPayload } from "../_shared/context.ts";

type EnvAccessor = { get: (key: string) => string | undefined };
type DenoCompat = { upgradeWebSocket?: (request: Request) => { response: Response; socket: WebSocket } };

const denoEnv: EnvAccessor | undefined = (globalThis as { Deno?: { env: EnvAccessor } }).Deno?.env;

const GEMINI_API_ENDPOINT = denoEnv?.get("GEMINI_API_ENDPOINT")
  ?? "wss://generativelanguage.googleapis.com/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent";
const GEMINI_API_KEY = denoEnv?.get("GEMINI_API_KEY");

if (!GEMINI_API_KEY) {
  console.warn("GEMINI_API_KEY missing: gemini-live-handler will fail until configured.");
}

function buildGeminiWebSocketUrl(sessionId: string) {
  const url = new URL(GEMINI_API_ENDPOINT);
  url.searchParams.set("key", GEMINI_API_KEY ?? "");
  url.searchParams.set("session", sessionId);
  return url.toString();
}

async function proxyWebSocket(request: Request, sessionId: string) {
  if (!GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY non configuré");
  }

  const upgrade = (globalThis as { Deno?: DenoCompat }).Deno?.upgradeWebSocket?.(request);
  if (!upgrade) {
    throw new Error("Votre environnement ne supporte pas upgradeWebSocket");
  }

  const clientSocket = upgrade.socket;

  const backendUrl = buildGeminiWebSocketUrl(sessionId);
  const backendSocket = new WebSocket(backendUrl);

  backendSocket.addEventListener("open", () => {
    console.log("Connected to Gemini Live");
  });

  backendSocket.addEventListener("message", (event: MessageEvent) => {
    if (event.data instanceof ArrayBuffer || event.data instanceof Blob) {
      clientSocket.send(event.data);
    } else {
      clientSocket.send(String(event.data));
    }
  });

  backendSocket.addEventListener("close", (event: CloseEvent) => {
    console.log("Gemini socket closed", event.code, event.reason);
    clientSocket.close(event.code, event.reason);
  });

  backendSocket.addEventListener("error", (event: Event) => {
    console.error("Gemini socket error", event);
    clientSocket.close();
  });

  clientSocket.addEventListener("message", (event: MessageEvent) => {
    if (backendSocket.readyState === WebSocket.OPEN) {
      backendSocket.send(event.data);
    }
  });

  clientSocket.addEventListener("close", () => {
    backendSocket.close();
  });

  clientSocket.addEventListener("error", () => {
    backendSocket.close();
  });

  return upgrade.response;
}

function parseJSON(body: unknown) {
  if (!body || typeof body !== "object") {
    throw new Error("Payload JSON invalide");
  }
  return body as Record<string, unknown>;
}

async function ensureSession(userId: string, sessionId: string | undefined, classId: string) {
  if (sessionId) {
    const { data, error } = await supabaseServiceRole
      .from("live_sessions")
      .select("id")
      .eq("id", sessionId)
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw new Error(`Erreur lors de la vérification de la session: ${error.message}`);
    }

    if (data) {
      return data.id;
    }
  }

  const { data: inserted, error: insertError } = await supabaseServiceRole
    .from("live_sessions")
    .insert({
      user_id: userId,
      class_id: classId,
      session_date: new Date().toISOString(),
      start_time: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (insertError || !inserted) {
    throw new Error(`Impossible de créer la session: ${insertError?.message}`);
  }

  return inserted.id;
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
      },
    });
  }

  if (request.method === "POST" || request.method === "PUT") {
    try {
      const user = await getUserFromRequest(request);
      if (!user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
      }

      const body = parseJSON(await request.json());
      const payload = validateContextPayload(body.context ?? {});
      const sessionPayload = await buildContextResponse(user.id, payload);

      const sessionId = await ensureSession(user.id, typeof body.session_id === "string" ? body.session_id : undefined, payload.class_id);

      return new Response(JSON.stringify({
        session_id: sessionId,
        prompt: sessionPayload.prompt,
        context: sessionPayload.context,
      }), {
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      console.error("gemini-live-handler error", error);
      const message = error instanceof Error ? error.message : "Unknown error";
      return new Response(JSON.stringify({ error: message }), { status: 400 });
    }
  }

  if (request.method === "GET") {
    const url = new URL(request.url);
    const sessionId = url.searchParams.get("session_id");
    if (!sessionId) {
      return new Response(JSON.stringify({ error: "session_id est requis" }), { status: 400 });
    }

    return proxyWebSocket(request, sessionId);
  }

  return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405 });
}
