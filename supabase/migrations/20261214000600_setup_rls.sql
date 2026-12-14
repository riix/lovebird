create or replace function private.is_household_member(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members as hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
  );
$$;

create or replace function private.can_view_profile(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_profile_id = (select auth.uid())
    or exists (
      select 1
      from public.household_members as viewer
      join public.household_members as subject
        on subject.household_id = viewer.household_id
      where viewer.user_id = (select auth.uid())
        and subject.user_id = p_profile_id
    );
$$;

revoke all on function private.is_household_member(uuid) from public, anon;
revoke all on function private.can_view_profile(uuid) from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_household_member(uuid) to authenticated;
grant execute on function private.can_view_profile(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.expenses enable row level security;
alter table private.household_invites enable row level security;

revoke all on table public.profiles, public.households, public.household_members, public.expenses
  from anon, authenticated;
revoke all on table private.household_invites from public, anon, authenticated;

grant select on table public.profiles, public.households, public.household_members to authenticated;
grant update (nickname, avatar_url) on table public.profiles to authenticated;
grant select, insert, update, delete on table public.expenses to authenticated;

create policy profiles_select_self_and_partner
  on public.profiles for select to authenticated
  using ((select private.can_view_profile(id)));

create policy profiles_update_self
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy households_select_members
  on public.households for select to authenticated
  using ((select private.is_household_member(id)));

create policy household_members_select_same_household
  on public.household_members for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy expenses_select_household_members
  on public.expenses for select to authenticated
  using ((select private.is_household_member(household_id)));

create policy expenses_insert_self
  on public.expenses for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select private.is_household_member(household_id))
  );

create policy expenses_update_self
  on public.expenses for update to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_household_member(household_id))
  )
  with check (
    user_id = (select auth.uid())
    and (select private.is_household_member(household_id))
  );

create policy expenses_delete_self
  on public.expenses for delete to authenticated
  using (
    user_id = (select auth.uid())
    and (select private.is_household_member(household_id))
  );
