create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default '우리의 가계부'
    check (char_length(btrim(name)) between 1 and 80),
  created_by uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
