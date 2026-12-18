-- 가족 기념일(자녀·부모님 생일, 결혼기념일, 제사 등): 가계부별로 두 사람이 함께 등록·수정해요.
-- 매년 반복되고, 음력이면 해마다 앱에서 양력으로 바꿔 보여줘요(윤달은 평달 기준).
-- 설날·추석은 앱에 들어 있어서 여기에 저장하지 않아요.

create table public.anniversaries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  created_by uuid not null default auth.uid(),
  name text not null check (char_length(btrim(name)) between 1 and 12),
  kind text not null default 'birthday' check (kind in ('birthday', 'wedding', 'memorial', 'other')),
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  is_lunar boolean not null default false,
  -- 예상 지출(선택). 그 달 '나갈 예정'처럼 흐리게만 보여주고 합계에는 넣지 않아요.
  expected_amount integer check (expected_amount is null or expected_amount between 1 and 999999999),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint anniversaries_lunar_day_check check (not is_lunar or day <= 30)
);

create index anniversaries_household_idx on public.anniversaries (household_id);

create trigger anniversaries_set_updated_at
  before update on public.anniversaries
  for each row execute function private.set_updated_at();

alter table public.anniversaries enable row level security;
revoke all on table public.anniversaries from anon, authenticated;
grant select, delete on table public.anniversaries to authenticated;
grant insert (household_id, name, kind, month, day, is_lunar, expected_amount) on table public.anniversaries to authenticated;
grant update (name, kind, month, day, is_lunar, expected_amount) on table public.anniversaries to authenticated;

-- 부부 둘 다 보고, 등록하고, 고치고, 지울 수 있어요.
create policy anniversaries_select_household_members
  on public.anniversaries for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy anniversaries_insert_household_members
  on public.anniversaries for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and (select private.is_household_member(household_id))
  );

create policy anniversaries_update_household_members
  on public.anniversaries for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

create policy anniversaries_delete_household_members
  on public.anniversaries for delete to authenticated
  using ((select private.is_household_member(household_id)));

-- 지출을 기념일에 연결해요('작년 엄마 생신 때 32만원 썼어요'). 기념일을 지우면 연결만 풀려요.
alter table public.expenses
  add column anniversary_id uuid references public.anniversaries (id) on delete set null;

create index expenses_anniversary_idx on public.expenses (anniversary_id, expense_date desc)
  where anniversary_id is not null;

grant insert (anniversary_id) on table public.expenses to authenticated;
grant update (anniversary_id) on table public.expenses to authenticated;

-- 다른 가계부의 기념일에는 연결할 수 없어요.
create or replace function private.check_expense_anniversary()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.anniversary_id is not null and not exists (
    select 1 from public.anniversaries
    where id = new.anniversary_id and household_id = new.household_id
  ) then
    raise exception '같은 가계부의 기념일만 연결할 수 있어요.' using errcode = '23503';
  end if;
  return new;
end;
$$;

revoke all on function private.check_expense_anniversary() from public, anon, authenticated;

create trigger expenses_check_anniversary
  before insert or update of anniversary_id, household_id on public.expenses
  for each row
  when (new.anniversary_id is not null)
  execute function private.check_expense_anniversary();

alter publication supabase_realtime add table public.anniversaries;
alter table public.anniversaries replica identity full;
