import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useSupabase } from "../providers/supabase-provider";
import type { ClassRecord } from "../types/database";

const classesKey = ["classes"] as const;

export function useClasses() {
  const supabase = useSupabase();

  return useQuery({
    queryKey: classesKey,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("classes")
        .select("*")
        .order("created_at", { ascending: true });

      if (error) {
        throw error;
      }

      return (data ?? []) as ClassRecord[];
    },
  });
}

export type CreateClassPayload = {
  user_id: string;
  name: string;
  level?: string | null;
  sport?: string | null;
  academic_year?: string | null;
  description?: string | null;
  color?: string | null;
};

export function useCreateClass() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateClassPayload) => {
      const { data, error } = await supabase
        .from("classes")
        .insert(payload)
        .select("*")
        .single();

      if (error) {
        throw error;
      }

      return data as ClassRecord;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: classesKey });
    },
  });
}

export function useUpdateClass() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, user_id: _userId, ...updates }: Partial<CreateClassPayload> & { id: string }) => {
      const { data, error } = await supabase
        .from("classes")
        .update(updates)
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        throw error;
      }

      return data as ClassRecord;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: classesKey });
    },
  });
}

export function useDeleteClass() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("classes")
        .delete()
        .eq("id", id);

      if (error) {
        throw error;
      }

      return true;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: classesKey });
    },
  });
}
