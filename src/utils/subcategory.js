import { getCategory } from '../constants/categories.js';
import { getSubcategory, isGift } from '../constants/subcategories.js';

// 지출이나 반복 규칙의 DB 행 → 화면에 쓰는 종류 값(DESIGN.md 3.35).
// subcategory: 종류 id(없으면 null). gift: 경조사면 { kind, person }, 아니면 null.
// merchant: 화면에 보이는 이름. 경조사는 '김민수 결혼 · 메모', 나머지는 메모, 메모가 없으면 종류, 종류도 없으면 카테고리.
// detailLabel: 이름 아래에 붙는 말. 메모가 이름이면 종류(없으면 카테고리), 종류가 이름이면 카테고리.
export const describeExpense = (row) => {
  const memo = (row.memo || '').trim();
  const categoryLabel = getCategory(row.category).label;
  const item = getSubcategory(row.category, row.subcategory);
  const gift = isGift(row.category, item?.id) ? { kind: item.id, person: (row.gift_person || '').trim() } : null;
  const giftName = gift && [gift.person, item.name].filter(Boolean).join(' ');
  return {
    memo,
    categoryLabel,
    subcategory: item?.id || null,
    gift,
    merchant: (gift ? [giftName, memo].filter(Boolean).join(' · ') : memo || item?.name) || categoryLabel,
    detailLabel: (!gift && memo && item?.name !== memo && item?.name) || categoryLabel,
  };
};
