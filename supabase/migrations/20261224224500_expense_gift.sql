-- 경조사 칸(DESIGN.md 3.35): '경조사·기부·후원' 지출에 종류와 누구(둘 다 선택). 비어 있으면 기부 같은 보통 지출이에요.
-- 다른 카테고리의 지출에 값이 남아 있어도 앱은 보여주지 않아요. 누가 읽고 쓰는지는 지출의 규칙(RLS) 그대로예요.
alter table public.expenses
  add column gift_kind text check (gift_kind in ('wedding', 'funeral', 'baby', 'other')),
  add column gift_person text check (char_length(btrim(gift_person)) between 1 and 20);

-- 지출은 열마다 쓰기 권한을 줘요(고정 지출 마이그레이션 참고)
grant insert (gift_kind, gift_person), update (gift_kind, gift_person) on table public.expenses to authenticated;
