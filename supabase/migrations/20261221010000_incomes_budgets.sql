-- 수입/지출 결산(DESIGN.md 3.25): 수입 기록(주수입·추가수입)과 한 달 예산.
-- 모양과 권한은 지출(expenses)과 같아요: 같은 가계부 두 사람이 보고, 기록한 본인만 넣고 고치고 지워요.
-- 예산은 가계부에 하나라 두 사람 모두 정하고 바꿀 수 있고, set_budget 함수로만 바꿔요.

-- 1) 수입 기록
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

-- 2) 한 달 예산. effective_month(그 달 1일)부터 다음 줄이 나올 때까지 이어져요.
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
    raise exception '이 가계부의 예산을 바꿀 수 없어요.' using errcode = '42501';
  end if;
  if v_month < v_this_month or v_month > (v_this_month + interval '1 month')::date then
    raise exception '지난달 예산은 바꿀 수 없어요.' using errcode = '22023';
  end if;
  if p_amount is not null and (p_amount < 1 or p_amount > 999999999) then
    raise exception '예산은 1원부터 999,999,999원까지 정할 수 있어요.' using errcode = '22023';
  end if;

  insert into public.budgets (household_id, effective_month, amount, updated_by, updated_at)
  values (p_household_id, v_month, p_amount, v_user_id, now())
  on conflict (household_id, effective_month)
  do update set amount = excluded.amount, updated_by = excluded.updated_by, updated_at = excluded.updated_at;
end;
$$;

revoke all on function public.set_budget(uuid, date, integer) from public, anon;
grant execute on function public.set_budget(uuid, date, integer) to authenticated;

-- 3) 실시간: 상대방이 수입을 적거나 예산을 바꾸면 바로 보여요.
alter table public.incomes replica identity full;
alter table public.budgets replica identity full;
alter publication supabase_realtime add table public.incomes;
alter publication supabase_realtime add table public.budgets;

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
