-- 가계부 이름을 10자(한글 기준, 글자 수)로 제한하고,
-- 가계부 구성원이 설정에서 이름을 바꿀 수 있게 합니다.
-- 바뀐 이름은 Realtime으로 상대방 화면에도 바로 반영됩니다.

-- 기존에 10자를 넘는 이름은 앞 10자로 줄입니다.
update public.households
set name = btrim(left(btrim(name), 10))
where char_length(btrim(name)) > 10;

alter table public.households drop constraint if exists households_name_check;
alter table public.households
  add constraint households_name_check
  check (char_length(btrim(name)) between 1 and 10);

-- 가계부 만들기도 10자로 제한합니다.
create or replace function public.create_household(p_name text default '우리의 가계부')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_household_id uuid;
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
begin
  if v_user_id is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;

  if exists (
    select 1 from public.household_members where user_id = v_user_id
  ) then
    raise exception '이미 연결된 가계부가 있습니다.' using errcode = '23505';
  end if;

  if v_name is null then
    v_name := '우리의 가계부';
  end if;
  if char_length(v_name) > 10 then
    raise exception '가계부 이름은 10자 이하여야 합니다.' using errcode = '22023';
  end if;

  insert into public.households (name, created_by)
  values (v_name, v_user_id)
  returning id into v_household_id;

  insert into public.household_members (household_id, user_id)
  values (v_household_id, v_user_id);

  return v_household_id;
end;
$$;

-- 내가 속한 가계부의 이름을 바꿉니다. 두 구성원 모두 바꿀 수 있습니다.
create or replace function public.rename_household(p_name text)
returns public.households
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_household_id uuid;
  v_name text := nullif(btrim(coalesce(p_name, '')), '');
  v_row public.households;
begin
  if v_user_id is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;

  select household_id into v_household_id
  from public.household_members
  where user_id = v_user_id;

  if v_household_id is null then
    raise exception '연결된 가계부가 없습니다.' using errcode = 'P0002';
  end if;

  if v_name is null or char_length(v_name) > 10 then
    raise exception '가계부 이름은 1자 이상 10자 이하로 입력해 주세요.' using errcode = '22023';
  end if;

  update public.households
  set name = v_name
  where id = v_household_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.rename_household(text) from public, anon;
grant execute on function public.rename_household(text) to authenticated;

-- 상대방이 바꾼 이름을 실시간으로 받습니다.
alter table public.households replica identity full;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'households'
  ) then
    alter publication supabase_realtime add table public.households;
  end if;
end;
$$;
