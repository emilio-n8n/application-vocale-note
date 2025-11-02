import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { env } from "../config/env";
import { useSupabase } from "../providers/supabase-provider";

export type GeminiMessage = {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: string;
};

type GeminiStatus = "idle" | "connecting" | "connected" | "error";

type StartSessionPayload = {
  session_id?: string;
  class_id: string;
  student_ids?: string[];
};

export function useGeminiLive() {
  const supabase = useSupabase();
  const socketRef = useRef<WebSocket | null>(null);
  const [status, setStatus] = useState<GeminiStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<GeminiMessage[]>([]);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const appendMessage = useCallback((message: GeminiMessage) => {
    setMessages((prev: GeminiMessage[]) => [...prev, message]);
  }, []);

  const closeSocket = useCallback(() => {
    if (socketRef.current) {
      socketRef.current.close();
      socketRef.current = null;
    }
    setStatus("idle");
  }, []);

  const startSession = useCallback(async (payload: StartSessionPayload) => {
    try {
      setStatus("connecting");
      setError(null);

      const {
        data: response,
        error: invokeError,
      } = await supabase.functions.invoke("gemini-live-handler", {
        body: {
          session_id: payload.session_id,
          context: {
            class_id: payload.class_id,
            student_ids: payload.student_ids ?? [],
          },
        },
      });

      if (invokeError) {
        throw new Error(invokeError.message);
      }

      const newSessionId = (response as { session_id: string; prompt: string }).session_id;
      setSessionId(newSessionId);

      if (socketRef.current) {
        socketRef.current.close();
      }

      const wsUrl = new URL(`${env.supabaseUrl}/functions/v1/gemini-live-handler`);
      wsUrl.searchParams.set("session_id", newSessionId);

      const socket = new WebSocket(wsUrl.toString().replace("https://", "wss://"));
      socketRef.current = socket;

      socket.addEventListener("open", () => {
        setStatus("connected");
        appendMessage({
          role: "system",
          content: "Connexion Gemini Live établie.",
          timestamp: new Date().toISOString(),
        });
      });

      socket.addEventListener("message", (event) => {
        appendMessage({
          role: "assistant",
          content: typeof event.data === "string" ? event.data : "[données binaires]",
          timestamp: new Date().toISOString(),
        });
      });

      socket.addEventListener("close", () => {
        appendMessage({
          role: "system",
          content: "Connexion fermée.",
          timestamp: new Date().toISOString(),
        });
        setStatus("idle");
      });

      socket.addEventListener("error", () => {
        setError("Erreur WebSocket Gemini Live");
        setStatus("error");
      });

      const prompt = (response as { prompt?: string })?.prompt ?? "";
      if (prompt) {
        appendMessage({
          role: "assistant",
          content: prompt,
          timestamp: new Date().toISOString(),
        });
      }

      return {
        session_id: newSessionId,
        prompt,
      };
    } catch (err) {
      console.error("Gemini Live start error", err);
      setError(err instanceof Error ? err.message : "Erreur inconnue");
      setStatus("error");
      throw err;
    }
  }, [appendMessage, supabase]);

  const sendText = useCallback(async (text: string) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      appendMessage({
        role: "system",
        content: "Connexion inactive. Impossible d'envoyer le message.",
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const payload = JSON.stringify({ type: "text", text });
    socket.send(payload);
    appendMessage({ role: "user", content: text, timestamp: new Date().toISOString() });
  }, [appendMessage]);

  const sendBinary = useCallback((chunk: Blob | ArrayBuffer) => {
    const socket = socketRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return false;
    }
    socket.send(chunk);
    return true;
  }, []);

  const notebookEntries = useMemo(
    () => messages.filter((message: GeminiMessage) => message.role !== "system"),
    [messages],
  );

  useEffect(() => {
    return () => {
      closeSocket();
    };
  }, [closeSocket]);

  return {
    status,
    error,
    messages,
    notebookEntries,
    sessionId,
    startSession,
    sendText,
    sendBinary,
    closeSocket,
  };
}
