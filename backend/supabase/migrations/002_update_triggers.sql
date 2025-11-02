-- Trigger function to maintain updated_at columns
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$ language plpgsql;

-- Attach trigger to tables with updated_at columns
do $$
declare
  rec record;
begin
  for rec in select table_name from information_schema.columns where column_name = 'updated_at'
  loop
    execute format(
      'drop trigger if exists set_%s_updated_at on %I cascade',
      rec.table_name,
      rec.table_name
    );

    execute format(
      'create trigger set_%s_updated_at before update on %I for each row execute function set_updated_at()',
      rec.table_name,
      rec.table_name
    );
  end loop;
end;
$$;
