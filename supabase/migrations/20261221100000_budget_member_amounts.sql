-- 12/21 사용자: 지출 예산 입력 칸을 두 사람 각자로 나누고, 합을 함께 지출 예산으로 써요('합산으로 처리').
-- budgets.member_amounts: { "<user_id>": 금액 } (칸을 비우면 그 사람은 빠져요). amount는 늘 그 합이에요.
-- 두 사람 모두 두 칸을 다 정하고 바꿀 수 있어요('예산 둘 다 입력할 수 있는 권한').

alter table public.budgets add column member_amounts jsonb
  check (member_amounts is null or jsonb_typeof(member_amounts) = 'object');

-- 예전 set_budget(합계 하나만)은 칸 나눔을 지워요(예전 앱 화면에서 저장해도 합계가 어긋나지 않게).
create or replace function public.set_budget(p_household_id uuid, p_month date, p_amount integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_this_month date := date_trunc('month', (now() at time zone 'Asia/Seoul'))::date;
  v_month date := date_trunc('month', p_month)::date;
begin
  if v_user_id is null then
    raise exception '로그인이 필요해요.' using errcode = '28000';
  end if;
  if not private.is_household_member(p_household_id) then
    raise exception '이 가계부의 지출 예산을 바꿀 수 없어요.' using errcode = '42501';
  end if;
  if v_month < v_this_month or v_month > (v_this_month + interval '1 month')::date then
    raise exception '지난달 지출 예산은 바꿀 수 없어요.' using errcode = '22023';
  end if;
  if p_amount is not null and (p_amount < 1 or p_amount > 999999999) then
    raise exception '지출 예산은 1원부터 999,999,999원까지 정할 수 있어요.' using errcode = '22023';
  end if;

  insert into public.budgets (household_id, effective_month, amount, member_amounts, updated_by, updated_at)
  values (p_household_id, v_month, p_amount, null, v_user_id, now())
  on conflict (household_id, effective_month)
  do update set amount = excluded.amount, member_amounts = null, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
end;
$$;

-- 사람별 칸으로 정하기. p_amounts: { "<user_id>": 금액 } — 이 가계부 사람만, 금액은 1~999,999,999원 정수.
-- 모두 비우면(빈 객체) 그 달부터 예산 없음. 합계도 999,999,999원까지.
create or replace function public.set_budget_split(p_household_id uuid, p_month date, p_amounts jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_this_month date := date_trunc('month', (now() at time zone 'Asia/Seoul'))::date;
  v_month date := date_trunc('month', p_month)::date;
  v_key text;
  v_value jsonb;
  v_amount bigint;
  v_total bigint := 0;
begin
  if v_user_id is null then
    raise exception '로그인이 필요해요.' using errcode = '28000';
  end if;
  if not private.is_household_member(p_household_id) then
    raise exception '이 가계부의 지출 예산을 바꿀 수 없어요.' using errcode = '42501';
  end if;
  if v_month < v_this_month or v_month > (v_this_month + interval '1 month')::date then
    raise exception '지난달 지출 예산은 바꿀 수 없어요.' using errcode = '22023';
  end if;
  if p_amounts is null or jsonb_typeof(p_amounts) <> 'object' then
    raise exception '지출 예산을 읽을 수 없어요.' using errcode = '22023';
  end if;

  for v_key, v_value in select key, value from jsonb_each(p_amounts) loop
    if v_key !~ '^[0-9a-f-]{36}$' or not exists (
      select 1 from public.household_members
      where household_id = p_household_id and user_id = v_key::uuid
    ) then
      raise exception '이 가계부 사람의 지출 예산만 정할 수 있어요.' using errcode = '22023';
    end if;
    if jsonb_typeof(v_value) <> 'number' or (v_value::text)::numeric <> trunc((v_value::text)::numeric) then
      raise exception '지출 예산은 원 단위 숫자로 적어 주세요.' using errcode = '22023';
    end if;
    v_amount := (v_value::text)::bigint;
    if v_amount < 1 or v_amount > 999999999 then
      raise exception '지출 예산은 1원부터 999,999,999원까지 정할 수 있어요.' using errcode = '22023';
    end if;
    v_total := v_total + v_amount;
  end loop;

  if v_total > 999999999 then
    raise exception '두 사람 합이 999,999,999원을 넘을 수 없어요.' using errcode = '22023';
  end if;

  insert into public.budgets (household_id, effective_month, amount, member_amounts, updated_by, updated_at)
  values (
    p_household_id, v_month,
    nullif(v_total, 0)::integer,
    case when v_total = 0 then null else p_amounts end,
    v_user_id, now()
  )
  on conflict (household_id, effective_month)
  do update set amount = excluded.amount, member_amounts = excluded.member_amounts, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.set_budget_split(uuid, date, jsonb) from public, anon;
grant execute on function public.set_budget_split(uuid, date, jsonb) to authenticated;
