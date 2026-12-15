-- Enable Supabase Realtime (postgres_changes) for the tables the app subscribes to.
-- Without publication membership the server refuses the subscription, so a
-- partner's changes only appear after a manual refresh.

-- REPLICA IDENTITY FULL lets Realtime evaluate the `household_id=eq.<id>` filter
-- on DELETE events. RLS still limits DELETE payloads to the primary key.
alter table public.expenses replica identity full;
alter table public.household_members replica identity full;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    create publication supabase_realtime;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'expenses'
  ) then
    alter publication supabase_realtime add table public.expenses;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'household_members'
  ) then
    alter publication supabase_realtime add table public.household_members;
  end if;
end;
$$;
