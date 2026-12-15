-- 지출 카테고리를 12개로 재정리하고, 표시 이름 대신 고정 키로 저장한다.
alter table public.expenses
  drop constraint if exists expenses_category_check;

update public.expenses
set category = case category
  when '식사' then 'food'
  when '카페·간식' then 'cafe'
  when '장보기/생활용품' then 'mart'
  when '쇼핑' then 'shopping'
  when '교통/주유' then 'transport'
  when '주거비' then 'housing'
  when '통신요금' then 'housing'
  when '교육비' then 'education'
  when '보험/세금' then 'finance'
  when '경조사' then 'giving'
  else 'other'
end;

alter table public.expenses
  add constraint expenses_category_check check (category in (
    'food',
    'cafe',
    'mart',
    'shopping',
    'leisure',
    'health',
    'transport',
    'housing',
    'education',
    'finance',
    'giving',
    'other'
  ));
