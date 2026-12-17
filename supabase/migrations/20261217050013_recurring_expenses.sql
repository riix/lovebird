-- 고정 지출(매달 반복): 반복 규칙 테이블, 자동 기록 함수, 매일 도는 pg_cron 작업.
-- 날짜 기준은 한국 시간(Asia/Seoul)이에요.

create table public.recurring_expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  user_id uuid not null,
  amount integer not null check (amount >= 1),
  category text not null,
  memo text not null default '' check (char_length(memo) <= 200),
  day_of_month smallint not null check (day_of_month between 1 and 31),
  -- 마지막으로 자동 기록(또는 원본 지출)이 있는 달의 1일. 그다음 달부터 기록해요.
  last_month date not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recurring_expenses_owner_must_be_household_member
    foreign key (household_id, user_id)
    references public.household_members (household_id, user_id)
    on delete cascade
);

create index recurring_expenses_household_idx on public.recurring_expenses (household_id);
create index recurring_expenses_active_idx on public.recurring_expenses (active) where active;

create trigger recurring_expenses_set_updated_at
  before update on public.recurring_expenses
  for each row execute function private.set_updated_at();

alter table public.expenses
  add column recurring_id uuid references public.recurring_expenses (id) on delete set null;

create index expenses_recurring_idx on public.expenses (recurring_id, expense_date desc, created_at desc)
  where recurring_id is not null;

-- 클라이언트는 recurring_id를 직접 쓰지 못하게 열 단위 권한으로 좁혀요(반복 연결은 함수로만).
revoke insert, update on table public.expenses from authenticated;
grant insert (household_id, user_id, amount, category, memo, expense_date) on table public.expenses to authenticated;
grant update (amount, category, memo, expense_date) on table public.expenses to authenticated;

alter table public.recurring_expenses enable row level security;
revoke all on table public.recurring_expenses from anon, authenticated;
grant select on table public.recurring_expenses to authenticated;

create policy recurring_expenses_select_household_members
  on public.recurring_expenses for select to authenticated
  using ((select private.is_household_member(household_id)));

-- 반복 규칙 하나를 오늘(한국 시간)까지 따라잡아 기록해요. 기록한 건수를 돌려줘요.
-- 반복일이 그 달에 없으면(29~31일) 말일에 기록해요.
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
    insert into public.expenses (household_id, user_id, amount, category, memo, expense_date, recurring_id)
    values (r.household_id, r.user_id, r.amount, r.category, r.memo, v_day, r.id);
    update public.recurring_expenses set last_month = v_month where id = r.id;
    v_count := v_count + 1;
    v_month := (v_month + interval '1 month')::date;
  end loop;
  return v_count;
end;
$$;

-- 매일 도는 작업: 켜진 반복 규칙을 모두 따라잡아요.
create or replace function private.run_all_recurring_expenses()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  for v_id in select id from public.recurring_expenses where active loop
    v_total := v_total + private.run_recurring_expense(v_id);
  end loop;
  return v_total;
end;
$$;

revoke all on function private.run_recurring_expense(uuid) from public, anon, authenticated;
revoke all on function private.run_all_recurring_expenses() from public, anon, authenticated;

-- 내 지출을 매달 반복으로 켜요. 그 지출의 날짜·내용이 반복 규칙이 되고, 다음 달부터 기록해요.
-- 지난 반복일이 이미 지났으면 바로 따라잡아 기록하고, 그 건수를 돌려줘요.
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

  insert into public.recurring_expenses (household_id, user_id, amount, category, memo, day_of_month, last_month)
  values (e.household_id, e.user_id, e.amount, e.category, e.memo,
          extract(day from e.expense_date)::smallint, date_trunc('month', e.expense_date)::date)
  returning id into v_rule_id;

  update public.expenses set recurring_id = v_rule_id where id = e.id;
  return private.run_recurring_expense(v_rule_id);
end;
$$;

-- 반복 끄기: 부부 둘 다 할 수 있어요. 이미 기록된 지출은 그대로예요.
create or replace function public.stop_recurring_expense(p_rule_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household uuid;
begin
  select household_id into v_household from public.recurring_expenses where id = p_rule_id;
  if v_household is null or not private.is_household_member(v_household) then
    raise exception '반복을 찾을 수 없어요.' using errcode = '42501';
  end if;
  update public.recurring_expenses set active = false where id = p_rule_id and active;
end;
$$;

-- 앱을 열 때 우리 가계부의 밀린 반복을 따라잡아요(매일 작업이 늦거나 빠졌을 때 대비).
create or replace function public.run_household_recurring_expenses(p_household_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  if not private.is_household_member(p_household_id) then
    raise exception '가계부 멤버가 아니에요.' using errcode = '42501';
  end if;
  for v_id in select id from public.recurring_expenses where household_id = p_household_id and active loop
    v_total := v_total + private.run_recurring_expense(v_id);
  end loop;
  return v_total;
end;
$$;

revoke all on function public.start_recurring_expense(uuid) from public, anon;
revoke all on function public.stop_recurring_expense(uuid) from public, anon;
revoke all on function public.run_household_recurring_expenses(uuid) from public, anon;
grant execute on function public.start_recurring_expense(uuid) to authenticated;
grant execute on function public.stop_recurring_expense(uuid) to authenticated;
grant execute on function public.run_household_recurring_expenses(uuid) to authenticated;

-- 가장 최근 반복 항목을 고치면 다음 달에도 그 값으로 기록해요. 날짜를 옮기면 반복일도 바뀌어요.
-- 지난 자동 기록을 고치면 그 항목만 바뀌어요.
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

revoke all on function private.sync_recurring_from_expense() from public, anon, authenticated;

create trigger expenses_sync_recurring
  after update of amount, category, memo, expense_date on public.expenses
  for each row
  when (old.recurring_id is not null)
  execute function private.sync_recurring_from_expense();

alter publication supabase_realtime add table public.recurring_expenses;
alter table public.recurring_expenses replica identity full;

-- 매일 한국 시간 0시 5분(UTC 15:05)에 자동 기록.
create extension if not exists pg_cron;
select cron.schedule(
  'inko-recurring-expenses',
  '5 15 * * *',
  $$select private.run_all_recurring_expenses();$$
);
