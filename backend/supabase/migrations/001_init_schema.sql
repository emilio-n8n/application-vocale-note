-- Enable required extensions
create extension if not exists "pgcrypto";
create extension if not exists vector;

-- Classes table
create table if not exists classes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  level text,
  sport text,
  academic_year text,
  description text,
  color text,
  created_at timestamptz not null default timezone('utc', now())
);

-- Students table
create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references classes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  first_name text not null,
  last_name text not null,
  email text,
  sport_level text,
  strengths text[] default '{}',
  weaknesses text[] default '{}',
  personality_summary text,
  performance_summary text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Live sessions table
create table if not exists live_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  session_date date not null default timezone('utc', now())::date,
  sport text,
  activity_type text,
  start_time timestamptz not null default timezone('utc', now()),
  end_time timestamptz,
  session_transcript text,
  auto_generated_notes jsonb,
  session_summary text,
  metadata jsonb,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

-- Student evaluations table
create table if not exists student_evaluations (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references live_sessions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  performance_score numeric(5,2),
  technical_skills jsonb,
  physical_skills jsonb,
  attitude_score numeric(5,2),
  evaluation_text text,
  key_observations text[] default '{}',
  created_at timestamptz not null default timezone('utc', now())
);

-- Exports table
create table if not exists exports (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references live_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  export_type text not null,
  file_url text not null,
  created_at timestamptz not null default timezone('utc', now())
);

-- Embeddings table for RAG
create table if not exists embeddings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  document_type text not null,
  class_id uuid references classes(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  session_id uuid references live_sessions(id) on delete cascade,
  content text not null,
  metadata jsonb,
  embedding vector(1536) not null,
  created_at timestamptz not null default timezone('utc', now())
);

-- Context cache table
create table if not exists context_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  cache_key text unique not null,
  context_data jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default timezone('utc', now())
);

-- Indexes
create index if not exists idx_students_class on students(class_id);
create index if not exists idx_live_sessions_class on live_sessions(class_id);
create index if not exists idx_student_evaluations_session on student_evaluations(session_id);
create index if not exists idx_embeddings_user_type on embeddings(user_id, document_type);
create index if not exists idx_context_cache_user_key on context_cache(user_id, cache_key);

-- Vector index
create index if not exists embeddings_embedding_idx on embeddings using ivfflat (embedding vector_cosine_ops);

-- Row Level Security
alter table classes enable row level security;
alter table students enable row level security;
alter table live_sessions enable row level security;
alter table student_evaluations enable row level security;
alter table exports enable row level security;
alter table embeddings enable row level security;
alter table context_cache enable row level security;

-- Policies
create policy "Classes select own" on classes for select using (auth.uid() = user_id);
create policy "Classes modify own" on classes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Students select own" on students for select using (auth.uid() = user_id);
create policy "Students modify own" on students for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Live sessions select own" on live_sessions for select using (auth.uid() = user_id);
create policy "Live sessions modify own" on live_sessions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Evaluations select own" on student_evaluations for select using (auth.uid() = user_id);
create policy "Evaluations modify own" on student_evaluations for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Exports select own" on exports for select using (auth.uid() = user_id);
create policy "Exports modify own" on exports for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Embeddings select own" on embeddings for select using (auth.uid() = user_id);
create policy "Embeddings modify own" on embeddings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Context cache select own" on context_cache for select using (auth.uid() = user_id);
create policy "Context cache modify own" on context_cache for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- match_embeddings helper function
create or replace function match_embeddings(
  query_embedding vector(1536),
  match_threshold float,
  match_count int,
  filter_user_id uuid,
  filter_class_id uuid default null,
  filter_student_ids uuid[] default null
)
returns table (
  id uuid,
  content text,
  metadata jsonb,
  similarity float
)
language plpgsql
security definer
as $$
begin
  return query
  select
    e.id,
    e.content,
    e.metadata,
    1 - (e.embedding <=> query_embedding) as similarity
  from embeddings e
  where
    e.user_id = filter_user_id
    and (filter_class_id is null or e.class_id = filter_class_id)
    and (
      filter_student_ids is null or e.student_id = any(filter_student_ids)
    )
    and 1 - (e.embedding <=> query_embedding) > match_threshold
  order by e.embedding <=> query_embedding
  limit match_count;
end;
$$;
