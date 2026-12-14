create table public.household_members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  joined_at timestamptz not null default now(),
  constraint household_members_one_household_per_user unique (user_id),
  constraint household_members_household_user_unique unique (household_id, user_id)
);

create index household_members_household_id_idx
  on public.household_members (household_id, joined_at);

create or replace function private.enforce_household_member_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_member_count integer;
begin
  perform 1
  from public.households
  where id = new.household_id
  for update;

  if not found then
    raise exception '가계부를 찾을 수 없습니다.' using errcode = '23503';
  end if;

  select count(*)::integer
  into v_member_count
  from public.household_members
  where household_id = new.household_id;

  if v_member_count >= 2 then
    raise exception '가계부에는 최대 두 명까지 참여할 수 있습니다.' using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_household_member_limit() from public, anon, authenticated;

create trigger household_members_enforce_limit
  before insert on public.household_members
  for each row execute function private.enforce_household_member_limit();
