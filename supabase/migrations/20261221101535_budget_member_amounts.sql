-- 12/21 사용자: 지출 예산 입력 칸을 두 사람 각자로 나누고, 합을 함께 지출 예산으로 써요('합산으로 처리').
-- budgets.member_amounts: { "<user_id>": 금액 } (칸을 비우면 그 사람은 빠져요). amount는 늘 그 합이에요.
-- 각자 자기 칸만 적고 고쳐요(12/21 사용자 '각자 작성하지만 기록은 내것만'). 상대 칸은 볼 수만 있어요.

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

-- 내 칸만 정하기(p_amount null이면 내 칸을 비움). 상대 칸은 그 달에 적용되던 예산에서 그대로 가져와요.
-- 칸을 나누기 전 예산(합계 하나)은 그 예산을 정한 사람 칸으로 봐요. 가계부를 떠난 사람 칸은 빠져요.
-- 모든 칸이 비면 그 달부터 예산 없음. 합계는 999,999,999원까지.
create or replace function public.set_my_budget(p_household_id uuid, p_month date, p_amount integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_this_month date := date_trunc('month', (now() at time zone 'Asia/Seoul'))::date;
  v_month date := date_trunc('month', p_month)::date;
  v_current public.budgets%rowtype;
  v_amounts jsonb := '{}'::jsonb;
  v_total bigint;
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

  -- 그 달에 적용되던 예산(그 달 또는 그 전 가장 가까운 달)
  select * into v_current from public.budgets
  where household_id = p_household_id and effective_month <= v_month
  order by effective_month desc limit 1;

  if found and v_current.amount is not null then
    if v_current.member_amounts is not null then
      v_amounts := v_current.member_amounts;
    elsif v_current.updated_by is not null then
      v_amounts := jsonb_build_object(v_current.updated_by::text, v_current.amount);
    end if;
  end if;

  -- 지금 가계부 사람 칸만 남기고, 내 칸을 바꿔요.
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) into v_amounts
  from jsonb_each(v_amounts) e
  where e.key <> v_user_id::text
    and exists (select 1 from public.household_members m where m.household_id = p_household_id and m.user_id::text = e.key);
  if p_amount is not null then
    v_amounts := v_amounts || jsonb_build_object(v_user_id::text, p_amount);
  end if;

  select coalesce(sum((e.value::text)::bigint), 0) into v_total from jsonb_each(v_amounts) e;
  if v_total > 999999999 then
    raise exception '두 사람 합이 999,999,999원을 넘을 수 없어요.' using errcode = '22023';
  end if;

  insert into public.budgets (household_id, effective_month, amount, member_amounts, updated_by, updated_at)
  values (
    p_household_id, v_month,
    nullif(v_total, 0)::integer,
    case when v_total = 0 then null else v_amounts end,
    v_user_id, now()
  )
  on conflict (household_id, effective_month)
  do update set amount = excluded.amount, member_amounts = excluded.member_amounts, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.set_my_budget(uuid, date, integer) from public, anon;
grant execute on function public.set_my_budget(uuid, date, integer) to authenticated;
