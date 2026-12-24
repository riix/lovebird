// 화면 순서(DESIGN.md 3.27): 대시보드 카드와 미니앱 아이콘을 길게 눌러 옮긴 순서. 기기(localStorage)에만 저장해요.
const CARDS_KEY = 'inko.dashboardOrder';
const TOOLS_KEY = 'inko.toolOrder';

// order: 위→아래 순서(한 칸 화면). right: PC 두 칸에서 오른쪽 칸에 두는 카드.
export const DEFAULT_CARDS = { order: ['ticker', 'total', 'anniversary', 'calendar', 'recent', 'category'], right: ['recent', 'category'] };

export const CARD_TITLES = { ticker: '뉴스티커', total: '함께 쓴 돈', anniversary: '기념일', calendar: '달력', recent: '최근 지출', category: '어디에 썼을까요' };

const read = (key) => { try { return JSON.parse(window.localStorage.getItem(key)); } catch { return null; } };
const write = (key, value) => { try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* 저장 못 해도 이번엔 옮긴 대로 보여요 */ } };

// 저장된 순서를 지금 있는 것들에 맞춰요: 없어진 것은 빼고, 새로 생긴 것은 맨 뒤에.
const normalize = (saved, ids) => {
  const known = Array.isArray(saved) ? [...new Set(saved)].filter((id) => ids.includes(id)) : [];
  return [...known, ...ids.filter((id) => !known.includes(id))];
};

export const readToolOrder = (ids) => normalize(read(TOOLS_KEY), ids);
export const saveToolOrder = (ids) => write(TOOLS_KEY, ids);

// 저장한 뒤에 새로 생긴 카드는 처음 순서에서 바로 앞에 있는 카드 뒤에(맨 앞 카드면 맨 위에) 넣어요.
const placeNewCards = (saved) => {
  const { order: ids } = DEFAULT_CARDS;
  const order = [...new Set(saved)].filter((id) => ids.includes(id));
  ids.forEach((id, index) => { if (!order.includes(id)) order.splice(index ? order.indexOf(ids[index - 1]) + 1 : 0, 0, id); });
  return order;
};

export const readCardLayout = () => {
  const saved = read(CARDS_KEY);
  if (!Array.isArray(saved?.order) || !Array.isArray(saved?.right)) return DEFAULT_CARDS;
  const order = placeNewCards(saved.order);
  return { order, right: order.filter((id) => (saved.order.includes(id) ? saved.right : DEFAULT_CARDS.right).includes(id)) };
};
export const saveCardLayout = (layout) => write(CARDS_KEY, layout);

export const resetScreenOrder = () => {
  try { [CARDS_KEY, TOOLS_KEY].forEach((key) => window.localStorage.removeItem(key)); } catch { /* 무시 */ }
};

// 보이는 카드(ids)를 칸별로 나눠요. 두 칸이면 [왼쪽, 오른쪽], 한 칸이면 [전부].
export const toColumns = ({ order, right }, ids, isSplit) => {
  const visible = order.filter((id) => ids.includes(id));
  return isSplit ? [visible.filter((id) => !right.includes(id)), visible.filter((id) => right.includes(id))] : [visible];
};

// 칸별로 옮긴 결과를 저장할 모양으로. 지금 안 보이는 카드(예: 이 달엔 없는 기념일)는 바로 앞에 있던 카드 뒤에 그대로 둬요.
export const fromColumns = (columns, previous) => {
  const order = columns.flat();
  previous.order.forEach((id, index) => {
    if (order.includes(id)) return;
    order.splice(index ? order.indexOf(previous.order[index - 1]) + 1 : 0, 0, id);
  });
  if (columns.length === 1) return { order, right: previous.right };
  const [left, right] = columns;
  return { order, right: order.filter((id) => right.includes(id) || (!left.includes(id) && previous.right.includes(id))) };
};

export const moveItem = (list, from, to) => {
  const next = [...list];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
};
