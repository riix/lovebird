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
  if char_length(v_name) > 80 then
    raise exception '가계부 이름은 80자 이하여야 합니다.' using errcode = '22023';
  end if;

  insert into public.households (name, created_by)
  values (v_name, v_user_id)
  returning id into v_household_id;

  insert into public.household_members (household_id, user_id)
  values (v_household_id, v_user_id);

  return v_household_id;
end;
$$;

create or replace function public.create_household_invite()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_household_id uuid;
  v_member_count integer;
  v_code text;
begin
  if v_user_id is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;

  select household_id into v_household_id
  from public.household_members
  where user_id = v_user_id;

  if v_household_id is null then
    raise exception '먼저 가계부를 만들어 주세요.' using errcode = 'P0002';
  end if;

  perform 1 from public.households where id = v_household_id for update;

  select count(*)::integer into v_member_count
  from public.household_members
  where household_id = v_household_id;

  if v_member_count >= 2 then
    raise exception '가계부에 이미 두 명이 참여하고 있습니다.' using errcode = '23514';
  end if;

  delete from private.household_invites
  where household_id = v_household_id and accepted_at is null;

  v_code := encode(extensions.gen_random_bytes(16), 'hex');

  insert into private.household_invites (
    household_id, code_hash, created_by, expires_at
  ) values (
    v_household_id,
    encode(extensions.digest(convert_to(v_code, 'UTF8'), 'sha256'), 'hex'),
    v_user_id,
    now() + interval '7 days'
  );

  return v_code;
end;
$$;

create or replace function public.accept_household_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_code_hash text;
  v_invite_id uuid;
  v_household_id uuid;
  v_created_by uuid;
  v_member_count integer;
begin
  if v_user_id is null then
    raise exception '로그인이 필요합니다.' using errcode = '28000';
  end if;

  if p_code is null or btrim(p_code) !~ '^[0-9a-fA-F]{32}$' then
    raise exception '초대 코드가 올바르지 않거나 만료되었습니다.' using errcode = '22023';
  end if;

  v_code_hash := encode(
    extensions.digest(convert_to(lower(btrim(p_code)), 'UTF8'), 'sha256'), 'hex'
  );

  select id, household_id, created_by
  into v_invite_id, v_household_id, v_created_by
  from private.household_invites
  where code_hash = v_code_hash
    and accepted_at is null
    and expires_at > now();

  if v_invite_id is null then
    raise exception '초대 코드가 올바르지 않거나 만료되었습니다.' using errcode = 'P0002';
  end if;

  if v_created_by = v_user_id then
    raise exception '초대 코드를 만든 계정으로는 참여할 수 없습니다.' using errcode = '22023';
  end if;

  perform 1 from public.households where id = v_household_id for update;
  if not found then
    raise exception '가계부를 찾을 수 없습니다.' using errcode = 'P0002';
  end if;

  select created_by into v_created_by
  from private.household_invites
  where id = v_invite_id
    and accepted_at is null
    and expires_at > now()
  for update;

  if not found then
    raise exception '초대 코드가 이미 사용되었거나 만료되었습니다.' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.household_members where user_id = v_user_id
  ) then
    raise exception '이미 다른 가계부에 참여하고 있습니다.' using errcode = '23505';
  end if;

  select count(*)::integer into v_member_count
  from public.household_members
  where household_id = v_household_id;

  if v_member_count >= 2 then
    raise exception '가계부에 이미 두 명이 참여하고 있습니다.' using errcode = '23514';
  end if;

  insert into public.household_members (household_id, user_id)
  values (v_household_id, v_user_id);

  update private.household_invites
  set accepted_by = v_user_id, accepted_at = now()
  where id = v_invite_id;

  return v_household_id;
end;
$$;

revoke all on function public.create_household(text) from public, anon;
revoke all on function public.create_household_invite() from public, anon;
revoke all on function public.accept_household_invite(text) from public, anon;
grant execute on function public.create_household(text) to authenticated;
grant execute on function public.create_household_invite() to authenticated;
grant execute on function public.accept_household_invite(text) to authenticated;
