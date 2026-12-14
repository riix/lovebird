create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null,
  user_id uuid not null,
  amount integer not null check (amount >= 1),
  category text not null check (category in (
    '식사',
    '카페·간식',
    '장보기/생활용품',
    '쇼핑',
    '교통/주유',
    '보험/세금',
    '경조사',
    '기타'
  )),
  memo text not null default '' check (char_length(memo) <= 200),
  expense_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expenses_writer_must_be_household_member
    foreign key (household_id, user_id)
    references public.household_members (household_id, user_id)
    on delete cascade
);

create index expenses_household_date_idx
  on public.expenses (household_id, expense_date desc, created_at desc);

create index expenses_household_category_date_idx
  on public.expenses (household_id, category, expense_date desc);

create index expenses_user_date_idx
  on public.expenses (user_id, expense_date desc);

create or replace function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function private.set_updated_at() from public, anon, authenticated;

create trigger expenses_set_updated_at
  before update on public.expenses
  for each row execute function private.set_updated_at();
