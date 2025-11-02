-- Create storage bucket for exports if it doesn't exist
insert into storage.buckets (id, name, public)
select 'exports', 'exports', false
where not exists (
  select 1 from storage.buckets where id = 'exports'
);

-- Sample seed data for development
with teacher as (
  insert into auth.users (id, email)
  values (gen_random_uuid(), 'teacher@example.com')
  on conflict (email) do nothing
  returning id
)
insert into classes (user_id, name, level, sport, academic_year, description, color)
select
  coalesce((select id from teacher), (select id from auth.users where email = 'teacher@example.com')),
  '6ème A',
  'Collège',
  'Football',
  '2024-2025',
  'Classe sportive dynamique',
  '#2563eb'
on conflict do nothing;
