-- 12/21 사용자: 수입은 나중에 따로 관리하기로 하고 'db 정리' → 수입 관련 DB를 지워요.
-- 지출 예산(budgets·set_budget)은 그대로 둬요.

-- 1) 자동 기록 예약 끄기
select cron.unschedule('inko-recurring-incomes')
where exists (select 1 from cron.job where jobname = 'inko-recurring-incomes');

-- 2) 회원 탈퇴 함수에서 수입 부분 빼기(PR 85 모양으로 되돌림)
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
      -- 혼자 쓰던 가계부: 가계부째 지워요(지출·예산·고정 지출·기념일·초대 코드 모두).
      delete from public.households where id = v_household_id;
    else
      select nickname into v_nickname from public.profiles where id = v_user_id;

      delete from public.recurring_expenses
      where household_id = v_household_id and user_id = v_user_id;

      if not coalesce(p_keep_records, true) then
        delete from public.expenses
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

-- 3) 함수·트리거·표 지우기(표를 지우면 실시간 목록·정책·트리거·인덱스도 함께 빠져요)
drop function if exists public.start_recurring_income(uuid);
drop function if exists public.stop_recurring_income(uuid);
drop function if exists public.run_household_recurring_incomes(uuid);
drop function if exists private.run_all_recurring_incomes();
drop function if exists private.run_recurring_income(uuid);
drop table if exists public.incomes;
drop table if exists public.recurring_incomes;
drop function if exists private.sync_recurring_from_income();
