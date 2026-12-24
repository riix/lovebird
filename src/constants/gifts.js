// 경조사 종류(DESIGN.md 3.35). id는 DB에 저장돼요. name은 지출 이름에 붙는 말('김민수 결혼')이에요.
export const GIFT_CATEGORY = 'giving';
export const GIFT_PERSON_MAX = 20;
export const giftKinds = [
  { id: 'wedding', label: '결혼', name: '결혼', icon: 'heart' },
  { id: 'funeral', label: '장례', name: '장례', icon: 'candle' },
  { id: 'baby', label: '돌', name: '돌', icon: 'cake' },
  { id: 'other', label: '기타', name: '경조사', icon: 'star' },
];
export const getGiftKind = (id) => giftKinds.find((kind) => kind.id === id) || giftKinds[giftKinds.length - 1];
