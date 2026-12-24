// oldLabels: 예전 이름들. 그때 내보낸 엑셀도 가져올 수 있게 남겨요.
export const categories = [
  { id: 'food', label: '식비', color: '#e87f5d', icon: 'food' },
  { id: 'cafe', label: '카페·간식', color: '#b78a62', icon: 'cafe' },
  { id: 'mart', label: '편의점·마트·잡화', color: '#75a58b', icon: 'mart' },
  { id: 'shopping', label: '쇼핑', color: '#8d86be', icon: 'shopping' },
  { id: 'leisure', label: '취미·여행·유흥', color: '#4fa3b8', icon: 'leisure' },
  { id: 'health', label: '미용·운동·의료', color: '#d9708a', icon: 'health' },
  { id: 'transport', label: '교통·자동차', color: '#6d9bb5', icon: 'transport' },
  { id: 'housing', label: '주거·통신', color: '#6c9d91', icon: 'housing' },
  { id: 'education', label: '교육', color: '#8b83bd', icon: 'education' },
  { id: 'finance', label: '보험·세금·금융', color: '#d0a64e', icon: 'finance' },
  { id: 'giving', label: '기부금·후원·경조사', color: '#c98a6b', icon: 'giving', oldLabels: ['기부·후원·경조사', '경조사·기부·후원'] },
  { id: 'other', label: '기타', color: '#8e9692', icon: 'other' },
];

const categoriesById = Object.fromEntries(categories.map((category) => [category.id, category]));

// 아낄 수 있는 지출(DESIGN.md 3.34): 마음먹으면 줄일 수 있는 카테고리 묶음. 묶음을 바꾸려면 여기만 고치면 돼요.
export const SAVABLE_LABEL = '아낄 수 있는 지출';
const savableCategoryIds = ['food', 'cafe', 'mart', 'shopping', 'leisure'];
export const isSavableCategory = (id) => savableCategoryIds.includes(id);
export const SAVABLE_EXAMPLES = '쇼핑 등'; // 문장에서 이름 앞에 붙이는 보기(12/25 사용자)
export const savableLabels = categories.filter(({ id }) => isSavableCategory(id)).map(({ label }) => label).join(', ');

export const defaultCategoryId = categories[0].id;

export const getCategory = (id) => categoriesById[id] || categoriesById.other;
