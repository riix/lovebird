export const getExpenseStats = (expenses, month) => {
  const currentMonth = expenses.filter((expense) => expense.date.startsWith(month));
  const total = currentMonth.reduce((sum, expense) => sum + expense.amount, 0);
  const people = currentMonth.reduce((result, expense) => {
    result[expense.person] = (result[expense.person] || 0) + expense.amount;
    return result;
  }, {});
  const categories = currentMonth.reduce((result, expense) => {
    result[expense.category] = (result[expense.category] || 0) + expense.amount;
    return result;
  }, {});

  return { total, people, categories, expenses: currentMonth };
};

const pad = (value) => String(value).padStart(2, '0');
const daysInMonth = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
const previousMonthOf = (month) => {
  const date = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 2, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}`;
};
const sumByCategory = (expenses, from, to) => expenses
  .filter((expense) => expense.date >= from && expense.date <= to)
  .reduce((result, expense) => {
    result[expense.category] = (result[expense.category] || 0) + expense.amount;
    result.$total += expense.amount;
    return result;
  }, { $total: 0 });

// 이번 달이면 1일~오늘을 지난달 1일~같은 날(지난달 말일을 넘지 않게)과 비교하고,
// 지난 달을 보고 있으면 그 달 전체를 그 전 달 전체와 비교해요.
export const getCategoryComparison = (expenses, month, today = new Date()) => {
  const todayMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
  const isCurrent = month === todayMonth;
  const endDay = isCurrent ? today.getDate() : daysInMonth(month);
  const prevMonth = previousMonthOf(month);
  const prevEndDay = Math.min(endDay, daysInMonth(prevMonth));
  const current = sumByCategory(expenses, `${month}-01`, `${month}-${pad(endDay)}`);
  const previous = sumByCategory(expenses, `${prevMonth}-01`, `${prevMonth}-${pad(prevEndDay)}`);

  const compare = (categoryId) => {
    if (!previous.$total) return { status: 'no-history' };
    const before = previous[categoryId] || 0;
    const now = current[categoryId] || 0;
    if (!before) return { status: 'new' };
    const percent = Math.round(((now - before) / before) * 100);
    if (percent === 0) return { status: 'same', percent: 0 };
    return { status: percent > 0 ? 'up' : 'down', percent: Math.abs(percent) };
  };

  return { compare, isCurrent, endDay, prevMonth, prevEndDay };
};

// 총액 추이: 비교 구간은 카테고리 비교와 같아요(이번 달이면 1일~오늘 vs 지난달 1일~같은 날).
export const getTotalComparison = (expenses, month, today = new Date()) => {
  const { endDay, prevMonth, prevEndDay } = getCategoryComparison(expenses, month, today);
  const now = sumByCategory(expenses, `${month}-01`, `${month}-${pad(endDay)}`).$total;
  const before = sumByCategory(expenses, `${prevMonth}-01`, `${prevMonth}-${pad(prevEndDay)}`).$total;
  if (!before) return { status: 'no-history' };
  const percent = Math.round(((now - before) / before) * 100);
  if (percent === 0) return { status: 'same', percent: 0 };
  return { status: percent > 0 ? 'up' : 'down', percent: Math.abs(percent) };
};

// 사람별 마지막 기록 후 지난 날 수(오늘 기록했으면 0). 기록한 시각(createdAt) 기준이고, 없으면 지출 날짜로 봐요.
// 월 이동과 무관하게 오늘 기준이에요. 기록이 하나도 없으면 null.
const toLocalDay = (value) => {
  const date = new Date(value);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
};
export const getDaysSinceLastRecord = (expenses, person, today = new Date()) => {
  const times = expenses
    .filter((expense) => expense.person === person)
    .map((expense) => (expense.createdAt ? toLocalDay(expense.createdAt) : Date.parse(`${expense.date}T00:00:00Z`)));
  if (!times.length) return null;
  return Math.max(0, Math.round((toLocalDay(today) - Math.max(...times)) / 86400000));
};
