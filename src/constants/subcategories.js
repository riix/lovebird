// 카테고리 안의 종류(DESIGN.md 3.35). id는 DB에 저장돼요(고를 수 있는 값은 DB에서도 막으니 함께 고쳐요).
// name: 메모가 없을 때 지출 이름으로 쓰는 말. 비어 있으면('기타') 카테고리 이름을 써요.
export const GIFT_CATEGORY = 'giving';
export const GIFT_PERSON_MAX = 20;
// 기부금/후원은 '누구'를 적지 않고 미니 경조사 장부에도 안 나와요. 이 카테고리에서 매달 반복할 수 있는 종류는 이것뿐이에요.
export const DONATION = 'donation';

const subcategories = {
  [GIFT_CATEGORY]: [
    { id: DONATION, label: '기부금/후원', name: '기부금/후원' },
    { id: 'wedding', label: '결혼', name: '결혼', icon: 'heart' },
    { id: 'baby', label: '돌', name: '돌', icon: 'cake' },
    { id: 'funeral', label: '장례', name: '장례', icon: 'candle' },
    { id: 'other', label: '기타', name: '경조사', icon: 'star' },
  ],
  transport: [
    { id: 'transit', label: '대중교통', name: '대중교통' },
    { id: 'taxi', label: '택시', name: '택시' },
    { id: 'fuel', label: '주유', name: '주유' },
    { id: 'parking', label: '주차·통행료', name: '주차·통행료' },
    { id: 'repair', label: '정비', name: '정비' },
    { id: 'other', label: '기타' },
  ],
  housing: [
    { id: 'rent', label: '월세', name: '월세' },
    { id: 'maintenance', label: '관리비', name: '관리비' },
    { id: 'utility', label: '공과금', name: '공과금' },
    { id: 'telecom', label: '통신비', name: '통신비' },
    { id: 'other', label: '기타' },
  ],
};

export const isGift = (categoryId, id) => Boolean(id) && categoryId === GIFT_CATEGORY && id !== DONATION; // 경조사인지
export const hasSubcategories = (categoryId) => Boolean(subcategories[categoryId]);
export const getSubcategory = (categoryId, id) => subcategories[categoryId]?.find((item) => item.id === id) || null;
// 새로 골랐을 때 미리 골라 두는 종류(12/25 사용자: 기부금/후원)
export const getDefaultSubcategory = (categoryId) => (categoryId === GIFT_CATEGORY ? DONATION : '');
// repeat: 매달 반복이면 경조사는 고를 수 없어요.
export const getSubcategories = (categoryId, repeat) => (subcategories[categoryId] || []).filter((item) => !repeat || categoryId !== GIFT_CATEGORY || item.id === DONATION);
