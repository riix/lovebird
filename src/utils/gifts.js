import { GIFT_CATEGORY, getGiftKind } from '../constants/gifts.js';

// DB 행 → { kind, person }. 경조사 카테고리에서 종류를 고른 지출만, 아니면 null.
export const toGift = (row) => (row.category === GIFT_CATEGORY && row.gift_kind ? { kind: row.gift_kind, person: (row.gift_person || '').trim() } : null);

// 지출 이름: '김민수 결혼'(누구를 안 적었으면 '결혼')
export const getGiftName = ({ kind, person }) => [person, getGiftKind(kind).name].filter(Boolean).join(' ');

// 같은 사람인지 견주는 값: 띄어쓰기와 대소문자는 무시해요.
const personKey = (person) => person.replace(/\s+/g, '').toLowerCase();

// 경조사 장부(DESIGN.md 3.35): 사람별 묶음 [{ key, person, total, rows }]. 넣는 목록이 최신순이면 최근에 챙긴 사람부터예요.
// 이름을 안 적은 기록은 맨 뒤에 person ''으로 모아요.
export const groupGiftsByPerson = (expenses) => {
  const groups = new Map();
  expenses.forEach((expense) => {
    if (!expense.gift) return;
    const key = personKey(expense.gift.person);
    const group = groups.get(key) || { key, person: expense.gift.person, total: 0, rows: [] };
    group.total += expense.amount;
    group.rows.push(expense);
    groups.set(key, group);
  });
  const list = [...groups.values()];
  return [...list.filter((group) => group.key), ...list.filter((group) => !group.key)];
};
