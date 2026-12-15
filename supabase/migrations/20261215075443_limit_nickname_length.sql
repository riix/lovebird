-- 닉네임을 8자(한글 기준, 글자 수)로 제한합니다.
-- 기존에 8자를 넘는 닉네임은 앞 8자로 줄입니다.
update public.profiles
set nickname = left(btrim(nickname), 8)
where char_length(btrim(nickname)) > 8;

alter table public.profiles drop constraint if exists profiles_nickname_check;
alter table public.profiles
  add constraint profiles_nickname_check
  check (char_length(btrim(nickname)) between 1 and 8);

create or replace function private.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nickname text;
begin
  v_nickname := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'nickname'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    '사용자'
  );

  insert into public.profiles (id, nickname, avatar_url)
  values (
    new.id,
    btrim(left(v_nickname, 8)),
    nullif(new.raw_user_meta_data ->> 'avatar_url', '')
  );

  return new;
end;
$$;

revoke all on function private.handle_new_auth_user() from public, anon, authenticated;
