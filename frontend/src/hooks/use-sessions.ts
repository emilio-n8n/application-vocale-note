import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useSupabase } from "../providers/supabase-provider";
import type { LiveSessionRecord } from "../types/database";

const sessionsKey = ["sessions"] as const;

export function useSessions() {
  const supabase = useSupabase();

  return useQuery({
    queryKey: sessionsKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("live_sessions")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as LiveSessionRecord[];
    },
  });
}

type UpdateSessionPayload = {
  id: string;
  session_transcript?: string | null;
  session_summary?: string | null;
  end_time?: string | null;
  metadata?: Record<string, unknown> | null;
};

export function useUpdateSession() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdateSessionPayload) => {
      const { id, ...updates } = payload;
      const { data, error } = await supabase
        .from("live_sessions")
        .update(updates)
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        throw error;
      }

      return data as LiveSessionRecord;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: sessionsKey });
    },
  });
}
