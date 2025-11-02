import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useSupabase } from "../providers/supabase-provider";
import type { StudentRecord } from "../types/database";

const studentsKey = (classId: string | null) => ["students", classId ?? "all"] as const;

export function useStudents(classId?: string) {
  const supabase = useSupabase();

  return useQuery({
    queryKey: studentsKey(classId ?? null),
    queryFn: async () => {
      let query = supabase.from("students").select("*").order("last_name", { ascending: true });

      if (classId) {
        query = query.eq("class_id", classId);
      }

      const { data, error } = await query;

      if (error) {
        throw error;
      }

      return (data ?? []) as StudentRecord[];
    },
  });
}

export type CreateStudentPayload = Omit<StudentRecord, "id" | "created_at" | "updated_at" | "user_id">;

export function useCreateStudent() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: CreateStudentPayload) => {
      const { data, error } = await supabase
        .from("students")
        .insert(payload)
        .select("*")
        .single();

      if (error) {
        throw error;
      }

      return data as StudentRecord;
    },
    onSuccess: (student: StudentRecord) => {
      void queryClient.invalidateQueries({ queryKey: studentsKey(student.class_id) });
      void queryClient.invalidateQueries({ queryKey: studentsKey(null) });
    },
  });
}

export function useUpdateStudent() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, class_id, ...updates }: Partial<CreateStudentPayload> & { id: string; class_id: string }) => {
      const { data, error } = await supabase
        .from("students")
        .update(updates)
        .eq("id", id)
        .select("*")
        .single();

      if (error) {
        throw error;
      }

      return data as StudentRecord;
    },
    onSuccess: (student: StudentRecord) => {
      void queryClient.invalidateQueries({ queryKey: studentsKey(student.class_id) });
      void queryClient.invalidateQueries({ queryKey: studentsKey(null) });
    },
  });
}

export function useDeleteStudent() {
  const supabase = useSupabase();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, class_id }: { id: string; class_id: string }) => {
      const { error } = await supabase
        .from("students")
        .delete()
        .eq("id", id);

      if (error) {
        throw error;
      }

      return true;
    },
    onSuccess: (_data: boolean, variables: { id: string; class_id: string }) => {
      void queryClient.invalidateQueries({ queryKey: studentsKey(variables.class_id) });
      void queryClient.invalidateQueries({ queryKey: studentsKey(null) });
    },
  });
}
