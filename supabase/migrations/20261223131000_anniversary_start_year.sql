-- 가족 기념일의 시작 연도(선택): 태어난 해, 결혼한 해, 돌아가신 해.
-- 적으면 '10주년', '70번째 생신', '5주기'처럼 몇 번째인지 보여줘요. 음력 기념일이면 음력 연도예요.
-- 올해보다 뒤인 연도는 앱에서 막아요(check에는 오늘 날짜를 쓸 수 없어요).
alter table public.anniversaries
  add column start_year smallint
  constraint anniversaries_start_year_check check (start_year between 1900 and 2100);

-- anniversaries는 열 단위로 쓰기 권한을 주고 있어서 새 열도 따로 열어요(읽기는 테이블 전체 권한).
grant insert (start_year), update (start_year) on table public.anniversaries to authenticated;
