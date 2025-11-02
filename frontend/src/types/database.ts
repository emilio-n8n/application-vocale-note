export type ClassRecord = {
  id: string;
  user_id: string;
  name: string;
  level: string | null;
  sport: string | null;
  academic_year: string | null;
  description: string | null;
  color: string | null;
  created_at: string;
  updated_at: string;
};

export type StudentRecord = {
  id: string;
  class_id: string;
  user_id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  sport_level: string | null;
  strengths: string[] | null;
  weaknesses: string[] | null;
  personality_summary: string | null;
  performance_summary: string | null;
  created_at: string;
  updated_at: string;
};

export type LiveSessionRecord = {
  id: string;
  user_id: string;
  class_id: string;
  session_date: string | null;
  sport: string | null;
  activity_type: string | null;
  start_time: string | null;
  end_time: string | null;
  session_transcript: string | null;
  auto_generated_notes: Record<string, unknown> | null;
  session_summary: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
};

export type StudentEvaluationRecord = {
  id: string;
  session_id: string;
  student_id: string;
  user_id: string;
  performance_score: number | null;
  technical_skills: Record<string, number> | null;
  physical_skills: Record<string, number> | null;
  attitude_score: number | null;
  evaluation_text: string | null;
  key_observations: string[] | null;
  created_at: string;
  updated_at: string;
};

export type ExportRecord = {
  id: string;
  user_id: string;
  session_id: string;
  export_type: "pdf" | "csv" | string;
  file_url: string;
  metadata: Record<string, unknown> | null;
  created_at: string;
};

export type ContextDocument = {
  id: string;
  content: string;
  metadata: Record<string, unknown> | null;
  similarity: number;
};
