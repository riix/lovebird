-- 엑셀 기록 가져오기.
-- 앱이 파일을 기기 안에서 읽고, 미리보기에서 고른 기록을 500건씩 나눠 보내요.
-- 1) begin_expense_import: 가져오기 한 번을 시작해요. 연속 가져오기 제한을 여기서 세요.
--    한 사람당 10분에 1번, 하루(최근 24시간) 5번. 한 가계부에 가져온 기록은 하루 1만 건까지.
-- 2) import_expense_batch: 시작한 가져오기에 기록을 500건까지 넣어요.
-- 가계부와 기록한 사람은 파일 내용과 상관없이 '시작한 사람'과 그 가계부로 고정해요.

create table private.expense_imports (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null,
  planned_count integer not null check (planned_count between 1 and 10000),
  imported_count integer not null default 0 check (imported_count >= 0),
  created_at timestamptz not null default now(),
  constraint expense_imports_count_within_plan check (imported_count <= planned_count)
);

create index expense_imports_user_created_idx on private.expense_imports (user_id, created_at desc);
create index expense_imports_household_created_idx on private.expense_imports (household_id, created_at desc);

alter table private.expense_imports enable row level security;
revoke all on table private.expense_imports from public, anon, authenticated;

-- 'YYYY-MM-DD'가 실제로 있는 날짜인지(2월 30일 같은 날은 거짓).
create or replace function private.is_valid_ymd(p_value text)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
begin
  if p_value is null or p_value !~ '^\d{4}-\d{2}-\d{2}$' then
    return false;
  end if;
  return to_char(to_date(p_value, 'YYYY-MM-DD'), 'YYYY-MM-DD') = p_value;
exception when others then
  return false;
end;
$$;

revoke all on function private.is_valid_ymd(text) from public, anon, authenticated;

create or replace function public.begin_expense_import(p_household_id uuid, p_count integer)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_last timestamptz;
  v_today_runs integer;
  v_household_rows integer;
  v_wait integer;
  v_id uuid;
begin
  if v_uid is null then
    raise exception '로그인이 필요해요.' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.household_members
    where household_id = p_household_id and user_id = v_uid
  ) then
    raise exception '이 가계부에 가져올 수 없어요.' using errcode = '42501';
  end if;
  if p_count is null or p_count < 1 or p_count > 10000 then
    raise exception '한 번에 1만 건까지 가져올 수 있어요.' using errcode = '22023';
  end if;

  -- 같은 사람이 동시에 두 번 시작해도 한 번만 통과하게 줄을 세워요.
  perform pg_advisory_xact_lock(hashtextextended('expense_import:' || v_uid::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('expense_import_household:' || p_household_id::text, 0));

  select max(created_at) into v_last
  from private.expense_imports
  where user_id = v_uid;

  if v_last is not null and v_last > now() - interval '10 minutes' then
    v_wait := greatest(1, ceil(extract(epoch from (v_last + interval '10 minutes' - now())) / 60)::integer);
    raise exception '%분 뒤에 다시 가져올 수 있어요.', v_wait using errcode = 'P0001';
  end if;

  select count(*) into v_today_runs
  from private.expense_imports
  where user_id = v_uid and created_at > now() - interval '24 hours';

  if v_today_runs >= 5 then
    raise exception '가져오기는 하루 5번까지 할 수 있어요. 내일 다시 해 주세요.' using errcode = 'P0001';
  end if;

  -- 시작하고 다 넣지 못한 가져오기도 계획한 건수만큼 하루 몫으로 쳐요.
  select coalesce(sum(planned_count), 0) into v_household_rows
  from private.expense_imports
  where household_id = p_household_id and created_at > now() - interval '24 hours';

  if v_household_rows + p_count > 10000 then
    raise exception '한 가계부에는 하루 1만 건까지 가져올 수 있어요. 오늘은 %건 더 가져올 수 있어요.', greatest(0, 10000 - v_household_rows)
      using errcode = 'P0001';
  end if;

  insert into private.expense_imports (household_id, user_id, planned_count)
  values (p_household_id, v_uid, p_count)
  returning id into v_id;

  return v_id;
end;
$$;

-- p_offset: 이 묶음 앞에 이미 보낸 건수. p_rows: [{ "date": "2026-12-20", "amount": 12000, "category": "food", "memo": "점심" }, ...] 500건까지.
-- 하나라도 틀리면 이 묶음은 통째로 저장하지 않아요. 넣은 건수를 돌려줘요.
-- 응답을 못 받아 같은 묶음을 다시 보내도 두 번 들어가지 않아요(이미 넣은 묶음이면 그냥 건수만 돌려줘요).
create or replace function public.import_expense_batch(p_import_id uuid, p_offset integer, p_rows jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_import private.expense_imports%rowtype;
  v_count integer;
  v_max_date date := (date_trunc('month', (now() at time zone 'Asia/Seoul')) + interval '1 month - 1 day')::date;
  v_bad integer;
begin
  if v_uid is null then
    raise exception '로그인이 필요해요.' using errcode = '42501';
  end if;

  select * into v_import
  from private.expense_imports
  where id = p_import_id
  for update;

  if not found or v_import.user_id <> v_uid then
    raise exception '가져오기를 찾을 수 없어요. 처음부터 다시 해 주세요.' using errcode = '42501';
  end if;
  if v_import.created_at < now() - interval '30 minutes' then
    raise exception '가져오기 시간이 지났어요. 처음부터 다시 해 주세요.' using errcode = 'P0001';
  end if;
  -- 시작한 뒤 가계부에서 나갔으면 넣지 않아요.
  if not exists (
    select 1 from public.household_members
    where household_id = v_import.household_id and user_id = v_uid
  ) then
    raise exception '이 가계부에 가져올 수 없어요.' using errcode = '42501';
  end if;

  if p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception '가져올 기록이 없어요.' using errcode = '22023';
  end if;
  v_count := jsonb_array_length(p_rows);
  if v_count < 1 or v_count > 500 then
    raise exception '한 번에 500건까지 보낼 수 있어요.' using errcode = '22023';
  end if;
  if p_offset is not null and p_offset >= 0 and v_import.imported_count >= p_offset + v_count then
    return v_count; -- 이미 넣은 묶음
  end if;
  if p_offset is distinct from v_import.imported_count then
    raise exception '보내는 순서가 맞지 않아요. 처음부터 다시 해 주세요.' using errcode = '22023';
  end if;
  if v_import.imported_count + v_count > v_import.planned_count then
    raise exception '처음에 고른 건수보다 많아요. 처음부터 다시 해 주세요.' using errcode = '22023';
  end if;

  -- 값 다시 검사: 날짜 형식·범위, 금액 1~999,999,999 정수, 알려진 카테고리, 메모 200자.
  select count(*) into v_bad
  from jsonb_array_elements(p_rows) as r(value)
  where jsonb_typeof(r.value) <> 'object'
     or not private.is_valid_ymd(r.value ->> 'date')
     or jsonb_typeof(r.value -> 'amount') is distinct from 'number'
     or (r.value ->> 'amount') !~ '^\d{1,9}$'
     or coalesce(r.value ->> 'category', '') not in (
       'food', 'cafe', 'mart', 'shopping', 'leisure', 'health',
       'transport', 'housing', 'education', 'finance', 'giving', 'other'
     )
     or (r.value ? 'memo' and jsonb_typeof(r.value -> 'memo') not in ('string', 'null'))
     or char_length(coalesce(r.value ->> 'memo', '')) > 200;

  if v_bad > 0 then
    raise exception '날짜·금액·카테고리·메모가 올바르지 않은 기록이 %건 있어요.', v_bad using errcode = '22023';
  end if;

  select count(*) into v_bad
  from jsonb_array_elements(p_rows) as r(value)
  where (r.value ->> 'amount')::integer < 1
     or (r.value ->> 'date')::date < date '2000-01-01'
     or (r.value ->> 'date')::date > v_max_date;

  if v_bad > 0 then
    raise exception '날짜나 금액이 올바르지 않은 기록이 %건 있어요.', v_bad using errcode = '22023';
  end if;

  insert into public.expenses (household_id, user_id, amount, category, memo, expense_date)
  select
    v_import.household_id,
    v_uid,
    (r.value ->> 'amount')::integer,
    r.value ->> 'category',
    -- 줄바꿈·제어 문자는 빈칸으로 바꾸고 앞뒤 공백을 지워요.
    btrim(regexp_replace(coalesce(r.value ->> 'memo', ''), '[[:cntrl:]]+', ' ', 'g')),
    (r.value ->> 'date')::date
  from jsonb_array_elements(p_rows) as r(value);

  update private.expense_imports
  set imported_count = imported_count + v_count
  where id = v_import.id;

  return v_count;
end;
$$;

revoke all on function public.begin_expense_import(uuid, integer) from public, anon;
revoke all on function public.import_expense_batch(uuid, integer, jsonb) from public, anon;
grant execute on function public.begin_expense_import(uuid, integer) to authenticated;
grant execute on function public.import_expense_batch(uuid, integer, jsonb) to authenticated;
