alter table public.expenses
  drop constraint if exists expenses_category_check;

alter table public.expenses
  add constraint expenses_category_check check (category in (
    '식사',
    '카페·간식',
    '장보기/생활용품',
    '쇼핑',
    '교통/주유',
    '보험/세금',
    '교육비',
    '주거비',
    '통신요금',
    '경조사',
    '기타'
  ));
