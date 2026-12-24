-- 형광펜: 지출에 켜 두면 달력의 그날 금액과 목록의 메모에 노란 형광펜을 칠해요.
-- 지출 한 건에만 붙는 표시라 고정 지출 규칙(recurring_expenses)에는 두지 않아요. 자동 기록은 늘 꺼진 채로 들어가요.
alter table public.expenses
  add column is_highlighted boolean not null default false;

-- expenses는 열 단위로 쓰기 권한을 주고 있어서 새 열도 따로 열어요(읽기는 테이블 전체 권한, 고치기는 RLS로 본인 기록만).
grant insert (is_highlighted), update (is_highlighted) on table public.expenses to authenticated;
