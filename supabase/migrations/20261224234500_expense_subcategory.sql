-- 카테고리 안의 종류(DESIGN.md 3.35): 기부금·후원·경조사, 교통·자동차, 주거·통신. 목록은 src/constants/subcategories.js와 같아요.
-- 경조사에만 쓰던 gift_kind를 모든 카테고리에 쓰는 subcategory로 옮겨요. 이미 열려 있는 예전 화면이 읽을 수 있게 gift_kind는 남겨 두고, 새 앱은 쓰지 않아요.
alter table public.expenses
  add column subcategory text check (subcategory in ('donation', 'wedding', 'baby', 'funeral', 'transit', 'taxi', 'fuel', 'parking', 'repair', 'rent', 'maintenance', 'utility', 'telecom', 'other'));

update public.expenses set subcategory = gift_kind where gift_kind is not null;

-- 지출은 열마다 쓰기 권한을 줘요(고정 지출 마이그레이션 참고)
grant insert (subcategory), update (subcategory) on table public.expenses to authenticated;

alter table public.recurring_expenses
  add column subcategory text check (subcategory in ('donation', 'wedding', 'baby', 'funeral', 'transit', 'taxi', 'fuel', 'parking', 'repair', 'rent', 'maintenance', 'utility', 'telecom', 'other'));

-- 매달 반복에 남기는 종류: 결혼·돌 같은 경조사는 반복하지 않아서 기부금/후원만 남겨요.
create function private.recurring_subcategory(p_category text, p_subcategory text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_category = 'giving' and p_subcategory <> 'donation' then null else p_subcategory end;
$$;
revoke all on function private.recurring_subcategory(text, text) from public, anon, authenticated;

-- 아래 함수들은 예전 것에 subcategory만 더했어요.
-- 자동 기록: 규칙의 종류를 그대로 적어요.
create or replace function private.run_recurring_expense(p_rule_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.recurring_expenses;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_month date;
  v_day date;
  v_count integer := 0;
begin
  select * into r from public.recurring_expenses where id = p_rule_id and active for update skip locked;
  if not found then return 0; end if;

  v_month := (r.last_month + interval '1 month')::date;
  while v_month <= date_trunc('month', v_today)::date loop
    v_day := v_month + (least(r.day_of_month, extract(day from (v_month + interval '1 month - 1 day'))::int) - 1);
    exit when v_day > v_today;
    insert into public.expenses (household_id, user_id, amount, category, memo, expense_date, recurring_id, subcategory)
    values (r.household_id, r.user_id, r.amount, r.category, r.memo, v_day, r.id, r.subcategory);
    update public.recurring_expenses set last_month = v_month where id = r.id;
    v_count := v_count + 1;
    v_month := (v_month + interval '1 month')::date;
  end loop;
  return v_count;
end;
$$;

-- 반복 켜기
create or replace function public.start_recurring_expense(p_expense_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  e public.expenses;
  v_rule_id uuid;
begin
  select * into e from public.expenses where id = p_expense_id for update;
  if not found or e.user_id <> (select auth.uid()) or not private.is_household_member(e.household_id) then
    raise exception '내 지출만 반복으로 바꿀 수 있어요.' using errcode = '42501';
  end if;

  if e.recurring_id is not null and exists (
    select 1 from public.recurring_expenses where id = e.recurring_id and active
  ) then
    return 0;
  end if;

  insert into public.recurring_expenses (household_id, user_id, amount, category, memo, day_of_month, last_month, subcategory)
  values (e.household_id, e.user_id, e.amount, e.category, e.memo,
          extract(day from e.expense_date)::smallint, date_trunc('month', e.expense_date)::date,
          private.recurring_subcategory(e.category, e.subcategory))
  returning id into v_rule_id;

  update public.expenses set recurring_id = v_rule_id where id = e.id;
  return private.run_recurring_expense(v_rule_id);
end;
$$;

-- 가장 최근 반복 항목을 고치면 규칙의 종류도 따라가요.
create or replace function private.sync_recurring_from_expense()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_latest uuid;
begin
  if new.recurring_id is null then return new; end if;

  select id into v_latest
  from public.expenses
  where recurring_id = new.recurring_id
  order by expense_date desc, created_at desc
  limit 1;
  if v_latest is distinct from new.id then return new; end if;

  update public.recurring_expenses
  set amount = new.amount,
      category = new.category,
      memo = new.memo,
      subcategory = private.recurring_subcategory(new.category, new.subcategory),
      day_of_month = case when new.expense_date <> old.expense_date
        then extract(day from new.expense_date)::smallint else day_of_month end,
      last_month = greatest(last_month, date_trunc('month', new.expense_date)::date)
  where id = new.recurring_id
    and household_id = new.household_id
    and user_id = new.user_id
    and active;
  return new;
end;
$$;

drop trigger expenses_sync_recurring on public.expenses;
create trigger expenses_sync_recurring
  after update of amount, category, memo, expense_date, subcategory on public.expenses
  for each row
  when (old.recurring_id is not null)
  execute function private.sync_recurring_from_expense();

-- '나갈 예정' 수정: 인자가 늘어서 예전 함수를 지우고 새로 만들어요. 종류를 안 보내는 예전 화면에서도 그대로 불러요.
drop function public.update_recurring_expense(uuid, integer, text, text, smallint);
create function public.update_recurring_expense(
  p_rule_id uuid,
  p_amount integer,
  p_category text,
  p_memo text,
  p_day smallint,
  p_subcategory text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.recurring_expenses;
begin
  select * into r from public.recurring_expenses where id = p_rule_id and active for update;
  if not found or r.user_id <> (select auth.uid()) or not private.is_household_member(r.household_id) then
    raise exception '내가 켠 반복만 고칠 수 있어요.' using errcode = '42501';
  end if;
  if p_amount is null or p_amount < 1 then
    raise exception '1원 이상의 금액을 입력해 주세요.' using errcode = '22023';
  end if;
  if p_day is null or p_day not between 1 and 31 then
    raise exception '반복일은 1일부터 31일까지예요.' using errcode = '22023';
  end if;
  if p_category is null or p_category not in (
    'food', 'cafe', 'mart', 'shopping', 'leisure', 'health', 'transport',
    'housing', 'education', 'finance', 'giving', 'other'
  ) then
    raise exception '카테고리를 다시 골라 주세요.' using errcode = '22023';
  end if;
  if char_length(coalesce(p_memo, '')) > 200 then
    raise exception '메모는 200자까지 쓸 수 있어요.' using errcode = '22023';
  end if;

  update public.recurring_expenses
  set amount = p_amount,
      category = p_category,
      memo = btrim(coalesce(p_memo, '')),
      day_of_month = p_day,
      subcategory = private.recurring_subcategory(p_category, p_subcategory)
  where id = r.id;

  return private.run_recurring_expense(r.id);
end;
$$;

revoke all on function public.update_recurring_expense(uuid, integer, text, text, smallint, text) from public, anon;
grant execute on function public.update_recurring_expense(uuid, integer, text, text, smallint, text) to authenticated;
