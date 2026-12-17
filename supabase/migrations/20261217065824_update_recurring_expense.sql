-- 다음 달 '나갈 예정' 고정 지출 수정: 반복 규칙만 고쳐요(이미 기록된 지출은 그대로).
-- 반복을 켠 본인만 고칠 수 있어요. 고친 뒤 반복일이 이미 지났는데 이번 달 기록이 없으면 바로 따라잡아 기록하고, 그 건수를 돌려줘요.
create or replace function public.update_recurring_expense(
  p_rule_id uuid,
  p_amount integer,
  p_category text,
  p_memo text,
  p_day smallint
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
      day_of_month = p_day
  where id = r.id;

  return private.run_recurring_expense(r.id);
end;
$$;

revoke all on function public.update_recurring_expense(uuid, integer, text, text, smallint) from public, anon;
grant execute on function public.update_recurring_expense(uuid, integer, text, text, smallint) to authenticated;
