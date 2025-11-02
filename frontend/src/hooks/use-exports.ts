import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useSupabase } from "../providers/supabase-provider";
import type { ExportRecord } from "../types/database";

const exportsKey = ["exports"] as const;

export function useExports() {
  const supabase = useSupabase();

  return useQuery({
    queryKey: exportsKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("exports")
        .select("*")
        .order("created_at", { ascending: false });

      if (error) {
        throw error;
      }

      return (data ?? []) as ExportRecord[];
    },
  });
}

type CreateExportPayload = {
  session_id: string;
  export_type: "pdf" | "csv";
  include_transcript?: boolean;
};

export function useCreateExport() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ session_id, export_type, include_transcript = false }: CreateExportPayload) => {
      const { data, error } = await supabase.functions.invoke("export-handler", {
        body: {
          session_id,
          export_type,
          include_transcript,
        },
      });

      if (error) {
        throw error;
      }

      void queryClient.invalidateQueries({ queryKey: exportsKey });
      return data;
    },
  });
}
