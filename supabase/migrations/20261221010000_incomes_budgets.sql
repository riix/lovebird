-- 수입/지출 결산(DESIGN.md 3.25): 수입 기록(주수입·추가수입)과 한 달 예산.
-- 모양과 권한은 지출(expenses)과 같아요: 같은 가계부 두 사람이 보고, 기록한 본인만 넣고 고치고 지워요.
-- 예산은 가계부에 하나라 두 사람 모두 정하고 바꿀 수 있고, set_budget 함수로만 바꿔요.

-- 1) 수입 기록 (2-1의 고정 수입과 recurring_id로 이어져요)
create table public.incomes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid,
  kind text not null check (kind in ('main', 'extra')),
  amount integer not null check (amount between 1 and 999999999),
  memo text not null default '' check (char_length(memo) <= 200),
  income_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 탈퇴한 사람이 남긴 기록은 기록한 사람만 비워요(지출과 같음).
  constraint incomes_writer_must_be_household_member
    foreign key (household_id, user_id)
    references public.household_members (household_id, user_id)
    on delete set null (user_id)
);

create index incomes_household_date_idx
  on public.incomes (household_id, income_date desc, created_at desc);

create trigger incomes_set_updated_at
  before update on public.incomes
  for each row execute function private.set_updated_at();

alter table public.incomes enable row level security;
revoke all on table public.incomes from anon, authenticated;
grant select, delete on table public.incomes to authenticated;
grant insert (household_id, user_id, kind, amount, memo, income_date) on table public.incomes to authenticated;
grant update (kind, amount, memo, income_date) on table public.incomes to authenticated;

create policy incomes_select_household_members
  on public.incomes for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy incomes_insert_self
  on public.incomes for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select private.is_household_member(household_id))
  );

create policy incomes_update_self
  on public.incomes for update to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_household_member(household_id))
  )
  with check (
    user_id = (select auth.uid())
    and (select private.is_household_member(household_id))
  );

create policy incomes_delete_self
  on public.incomes for delete to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_household_member(household_id))
  );

-- 2) 한 달 지출 예산. effective_month(그 달 1일)부터 다음 줄이 나올 때까지 이어져요.
--    amount가 비어 있으면 '그 달부터 예산 없음'이에요(0원은 받지 않아요).
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  effective_month date not null check (extract(day from effective_month) = 1),
  amount integer check (amount is null or amount between 1 and 999999999),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint budgets_household_month_key unique (household_id, effective_month)
);

alter table public.budgets enable row level security;
revoke all on table public.budgets from anon, authenticated;
grant select on table public.budgets to authenticated;

create policy budgets_select_household_members
  on public.budgets for select to authenticated
  using ((select private.is_household_member(household_id)));

-- 예산 정하기·바꾸기·없애기(p_amount null). 이번 달(한국 시간)과 다음 달만 바꿀 수 있어요.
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

  insert into public.budgets (household_id, effective_month, amount, updated_by, updated_at)
  values (p_household_id, v_month, p_amount, v_user_id, now())
  on conflict (household_id, effective_month)
  do update set amount = excluded.amount, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.set_budget(uuid, date, integer) from public, anon;
grant execute on function public.set_budget(uuid, date, integer) to authenticated;

-- 2-1) 고정 수입(주수입 매달 반복). 고정 지출(recurring_expenses)과 같은 방식이에요.
--      내 주수입 기록을 반복으로 켜면 그 날짜·금액·메모가 규칙이 되고, 다음 달부터 반복일에 자동 기록해요.
create table public.recurring_incomes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  user_id uuid not null,
  amount integer not null check (amount between 1 and 999999999),
  memo text not null default '' check (char_length(memo) <= 200),
  day_of_month smallint not null check (day_of_month between 1 and 31),
  -- 마지막으로 기록이 있는 달의 1일. 그다음 달부터 기록해요.
  last_month date not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recurring_incomes_owner_must_be_household_member
    foreign key (household_id, user_id)
    references public.household_members (household_id, user_id)
    on delete cascade
);

create index recurring_incomes_household_idx on public.recurring_incomes (household_id);
create index recurring_incomes_active_idx on public.recurring_incomes (active) where active;

create trigger recurring_incomes_set_updated_at
  before update on public.recurring_incomes
  for each row execute function private.set_updated_at();

-- 반복 연결은 함수로만(클라이언트 열 권한에 recurring_id 없음).
alter table public.incomes
  add column recurring_id uuid references public.recurring_incomes (id) on delete set null;

create index incomes_recurring_idx on public.incomes (recurring_id, income_date desc, created_at desc)
  where recurring_id is not null;

alter table public.recurring_incomes enable row level security;
revoke all on table public.recurring_incomes from anon, authenticated;
grant select on table public.recurring_incomes to authenticated;

create policy recurring_incomes_select_household_members
  on public.recurring_incomes for select to authenticated
  using ((select private.is_household_member(household_id)));

-- 규칙 하나를 오늘(한국 시간)까지 따라잡아 기록해요. 반복일이 없는 달(29~31일)은 말일.
create or replace function private.run_recurring_income(p_rule_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.recurring_incomes;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_month date;
  v_day date;
  v_count integer := 0;
begin
  select * into r from public.recurring_incomes where id = p_rule_id and active for update skip locked;
  if not found then return 0; end if;

  v_month := (r.last_month + interval '1 month')::date;
  while v_month <= date_trunc('month', v_today)::date loop
    v_day := v_month + (least(r.day_of_month, extract(day from (v_month + interval '1 month - 1 day'))::int) - 1);
    exit when v_day > v_today;
    insert into public.incomes (household_id, user_id, kind, amount, memo, income_date, recurring_id)
    values (r.household_id, r.user_id, 'main', r.amount, r.memo, v_day, r.id);
    update public.recurring_incomes set last_month = v_month where id = r.id;
    v_count := v_count + 1;
    v_month := (v_month + interval '1 month')::date;
  end loop;
  return v_count;
end;
$$;

create or replace function private.run_all_recurring_incomes()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_total integer := 0;
begin
  for v_id in select id from public.recurring_incomes where active loop
    v_total := v_total + private.run_recurring_income(v_id);
  end loop;
  return v_total;
end;
$$;

revoke all on function private.run_recurring_income(uuid) from public, anon, authenticated;
revoke all on function private.run_all_recurring_incomes() from public, anon, authenticated;

-- 내 주수입 기록을 고정 수입으로 켜요. 지난 반복일이 이미 지났으면 바로 따라잡아 기록하고 그 건수를 돌려줘요.
create or replace function public.start_recurring_income(p_income_id uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  i public.incomes;
  v_rule_id uuid;
begin
  select * into i from public.incomes where id = p_income_id for update;
  if not found or i.user_id is distinct from (select auth.uid()) or not private.is_household_member(i.household_id) then
    raise exception '내 수입만 고정 수입으로 바꿀 수 있어요.' using errcode = '42501';
  end if;
  if i.kind <> 'main' then
    raise exception '주수입만 고정 수입으로 정할 수 있어요.' using errcode = '22023';
  end if;
  if i.recurring_id is not null and exists (
    select 1 from public.recurring_incomes where id = i.recurring_id and active
  ) then
    return 0;
  end if;

  insert into public.recurring_incomes (household_id, user_id, amount, memo, day_of_month, last_month)
  values (i.household_id, i.user_id, i.amount, i.memo,
          extract(day from i.income_date)::smallint, date_trunc('month', i.income_date)::date)
  returning id into v_rule_id;

  update public.incomes set recurring_id = v_rule_id where id = i.id;
  return private.run_recurring_income(v_rule_id);
end;
$$;

-- 고정 수입 끄기: 둘 다 할 수 있어요. 이미 기록된 수입은 그대로예요.
create or replace function public.stop_recurring_income(p_rule_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_household uuid;
begin
  select household_id into v_household from public.recurring_incomes where id = p_rule_id;
  if v_household is null or not private.is_household_member(v_household) then
    raise exception '반복을 찾을 수 없어요.' using errcode = '42501';
  end if;
  update public.recurring_incomes set active = false where id = p_rule_id and active;
end;
$$;

-- 앱을 열 때 우리 가계부의 밀린 고정 수입을 따라잡아요.
create or replace function public.run_household_recurring_incomes(p_household_id uuid)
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
  for v_id in select id from public.recurring_incomes where household_id = p_household_id and active loop
    v_total := v_total + private.run_recurring_income(v_id);
  end loop;
  return v_total;
end;
$$;

revoke all on function public.start_recurring_income(uuid) from public, anon;
revoke all on function public.stop_recurring_income(uuid) from public, anon;
revoke all on function public.run_household_recurring_incomes(uuid) from public, anon;
grant execute on function public.start_recurring_income(uuid) to authenticated;
grant execute on function public.stop_recurring_income(uuid) to authenticated;
grant execute on function public.run_household_recurring_incomes(uuid) to authenticated;

-- 가장 최근 고정 수입 기록을 고치면 다음 달에도 그 값으로 기록해요. 날짜를 옮기면 반복일도 바뀌어요.
-- 주수입이 아니게 바꾸면 반복은 꺼져요.
create or replace function private.sync_recurring_from_income()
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
  from public.incomes
  where recurring_id = new.recurring_id
  order by income_date desc, created_at desc
  limit 1;
  if v_latest is distinct from new.id then return new; end if;

  update public.recurring_incomes
  set amount = new.amount,
      memo = new.memo,
      active = active and new.kind = 'main',
      day_of_month = case when new.income_date <> old.income_date
        then extract(day from new.income_date)::smallint else day_of_month end,
      last_month = greatest(last_month, date_trunc('month', new.income_date)::date)
  where id = new.recurring_id
    and household_id = new.household_id
    and user_id = new.user_id
    and active;
  return new;
end;
$$;

revoke all on function private.sync_recurring_from_income() from public, anon, authenticated;

create trigger incomes_sync_recurring
  after update of kind, amount, memo, income_date on public.incomes
  for each row
  when (old.recurring_id is not null)
  execute function private.sync_recurring_from_income();

-- 매일 한국 시간 0시 5분(UTC 15:05)에 자동 기록(고정 지출과 같은 시각).
create extension if not exists pg_cron;
select cron.schedule(
  'inko-recurring-incomes',
  '5 15 * * *',
  $$select private.run_all_recurring_incomes();$$
);

-- 3) 실시간: 상대방이 수입을 적거나 예산을 바꾸면 바로 보여요.
alter table public.incomes replica identity full;
alter table public.budgets replica identity full;
alter publication supabase_realtime add table public.incomes;
alter publication supabase_realtime add table public.budgets;
alter table public.recurring_incomes replica identity full;
alter publication supabase_realtime add table public.recurring_incomes;

-- 4) 회원 탈퇴: '기록 지우기'를 고르면 내 수입 기록도 지워요(남기면 '탈퇴한 사람'으로 보여요).
--    예산은 가계부 것이라 그대로 두고, 정한 사람만 비워져요.
create or replace function public.delete_my_account(p_keep_records boolean default true)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_household_id uuid;
  v_partner_id uuid;
  v_nickname text;
begin
  if v_user_id is null then
    raise exception '로그인이 필요해요.' using errcode = '28000';
  end if;

  select household_id into v_household_id
  from public.household_members
  where user_id = v_user_id;

  if v_household_id is not null then
    perform 1 from public.households where id = v_household_id for update;

    select user_id into v_partner_id
    from public.household_members
    where household_id = v_household_id and user_id <> v_user_id
    limit 1;

    if v_partner_id is null then
      -- 혼자 쓰던 가계부: 가계부째 지워요(지출·수입·예산·고정 지출·기념일·초대 코드 모두).
      delete from public.households where id = v_household_id;
    else
      select nickname into v_nickname from public.profiles where id = v_user_id;

      delete from public.recurring_expenses
      where household_id = v_household_id and user_id = v_user_id;
      delete from public.recurring_incomes
      where household_id = v_household_id and user_id = v_user_id;

      if not coalesce(p_keep_records, true) then
        delete from public.expenses
        where household_id = v_household_id and user_id = v_user_id;
        delete from public.incomes
        where household_id = v_household_id and user_id = v_user_id;
      end if;

      update public.households
      set created_by = v_partner_id
      where id = v_household_id and created_by = v_user_id;

      insert into public.household_departures (household_id, nickname, kept_records)
      values (v_household_id, left(coalesce(nullif(btrim(v_nickname), ''), '상대방'), 40), coalesce(p_keep_records, true));
    end if;
  end if;

  update public.households as h
  set created_by = m.user_id
  from public.household_members as m
  where h.created_by = v_user_id
    and m.household_id = h.id
    and m.user_id <> v_user_id;

  delete from auth.refresh_tokens where user_id = v_user_id::text;
  delete from auth.sessions where user_id = v_user_id;
  delete from auth.users where id = v_user_id;
end;
$$;

revoke all on function public.delete_my_account(boolean) from public, anon;
grant execute on function public.delete_my_account(boolean) to authenticated;
