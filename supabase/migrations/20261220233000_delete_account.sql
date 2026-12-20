-- 회원 탈퇴(DESIGN.md 3.22): 지금 로그인한 본인만, 본인 계정만 지워요.
-- - 함께 쓰는 가계부: 내 기록은 남기거나(기본, 기록한 사람이 비어 '탈퇴한 사람'으로 보여요) 지워요.
--   내 고정 지출(매달 반복)은 꺼지고, 기념일은 가계부에 남아요. 상대방에게 '나갔어요' 알림을 한 번 남겨요.
-- - 혼자 쓰던 가계부: 가계부와 그 안의 모든 기록을 지워요.
-- - 로그인 계정(auth.users)과 Google 연결(identities)·로그인 세션·갱신 토큰까지 지워요.

-- 1) 탈퇴한 사람의 기록을 남길 수 있게: 멤버가 빠지면 기록한 사람만 비워요(행은 남김).
--    가계부를 지우면 기록도 함께 지워지도록 가계부 외래 키를 따로 둬요(그동안은 멤버 키를 거쳐 지워졌어요).
alter table public.expenses alter column user_id drop not null;

alter table public.expenses
  add constraint expenses_household_id_fkey
  foreign key (household_id) references public.households (id) on delete cascade;

alter table public.expenses drop constraint expenses_writer_must_be_household_member;
alter table public.expenses
  add constraint expenses_writer_must_be_household_member
  foreign key (household_id, user_id)
  references public.household_members (household_id, user_id)
  on delete set null (user_id);
-- 쓰기 규칙(RLS)은 그대로: user_id = auth.uid()만 쓰고 고칠 수 있어서, 비어 있는 기록은 아무도 고치거나 새로 만들 수 없어요.

-- 2) 상대방에게 보여 줄 '○○님이 가계부를 나갔어요' 알림(한 번 보면 seen_at이 채워져요).
create table public.household_departures (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  nickname text not null check (char_length(nickname) between 1 and 40),
  kept_records boolean not null,
  left_at timestamptz not null default now(),
  seen_at timestamptz
);

create index household_departures_household_idx
  on public.household_departures (household_id, left_at desc);

alter table public.household_departures enable row level security;
revoke all on table public.household_departures from public, anon, authenticated;
grant select on table public.household_departures to authenticated;
grant update (seen_at) on table public.household_departures to authenticated;

create policy household_departures_select_members
  on public.household_departures for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy household_departures_update_members
  on public.household_departures for update to authenticated
  using ((select private.is_household_member(household_id)))
  with check ((select private.is_household_member(household_id)));

-- 3) 탈퇴 함수. 인자로 사용자 ID를 받지 않아요: 언제나 auth.uid() 본인만 처리해요.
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
    -- 같은 때 상대방이 초대를 받거나 나가는 것과 겹치지 않게 가계부를 잠가요.
    perform 1 from public.households where id = v_household_id for update;

    select user_id into v_partner_id
    from public.household_members
    where household_id = v_household_id and user_id <> v_user_id
    limit 1;

    if v_partner_id is null then
      -- 혼자 쓰던 가계부: 가계부째 지워요(지출·고정 지출·기념일·초대 코드 모두).
      delete from public.households where id = v_household_id;
    else
      select nickname into v_nickname from public.profiles where id = v_user_id;

      -- 내 고정 지출은 꺼요(이미 기록된 지출은 반복 연결만 풀려요).
      delete from public.recurring_expenses
      where household_id = v_household_id and user_id = v_user_id;

      if not coalesce(p_keep_records, true) then
        delete from public.expenses
        where household_id = v_household_id and user_id = v_user_id;
      end if;

      -- 가계부를 만든 사람이 나면 상대방에게 넘겨요(안 그러면 계정 삭제와 함께 가계부가 지워져요).
      update public.households
      set created_by = v_partner_id
      where id = v_household_id and created_by = v_user_id;

      insert into public.household_departures (household_id, nickname, kept_records)
      values (v_household_id, left(coalesce(nullif(btrim(v_nickname), ''), '상대방'), 40), coalesce(p_keep_records, true));
    end if;
  end if;

  -- 혹시 내가 만들었지만 다른 사람만 남은 가계부가 있으면 그 사람에게 넘겨요.
  update public.households as h
  set created_by = m.user_id
  from public.household_members as m
  where h.created_by = v_user_id
    and m.household_id = h.id
    and m.user_id <> v_user_id;

  -- 로그인 토큰을 바로 무효로: 갱신 토큰과 세션을 지우고 계정을 지워요.
  -- (profiles·household_members·초대 코드·Google 연결은 계정과 함께 지워지고, 남기기로 한 지출은 기록한 사람만 비워져요.)
  delete from auth.refresh_tokens where user_id = v_user_id::text;
  delete from auth.sessions where user_id = v_user_id;
  delete from auth.users where id = v_user_id;
end;
$$;

revoke all on function public.delete_my_account(boolean) from public, anon;
grant execute on function public.delete_my_account(boolean) to authenticated;
