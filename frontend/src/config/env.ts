type Env = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  geminiApiKey: string | undefined;
};

function assertEnv(variable: string | undefined, name: string): string {
  if (!variable) {
    throw new Error(`Missing environment variable: ${name}`);
  }
  return variable;
}

export const env: Env = {
  supabaseUrl: assertEnv(import.meta.env.VITE_SUPABASE_URL, "VITE_SUPABASE_URL"),
  supabaseAnonKey: assertEnv(import.meta.env.VITE_SUPABASE_ANON_KEY, "VITE_SUPABASE_ANON_KEY"),
  geminiApiKey: import.meta.env.VITE_GEMINI_API_KEY,
};
