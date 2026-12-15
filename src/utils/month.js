export const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

export const formatMonth = (value) => new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric', month: 'long', timeZone: 'UTC',
}).format(new Date(`${value}-01T00:00:00Z`));

// 같은 해면 "12월", 다른 해면 "2025년 12월"
export const formatShortMonth = (value) => {
  const monthNumber = Number(value.slice(5));
  return value.slice(0, 4) === getCurrentMonth().slice(0, 4) ? `${monthNumber}월` : `${value.slice(0, 4)}년 ${monthNumber}월`;
};

// 이번 달 + 기록이 있는 달, 최신순
export const getMonthOptions = (expenses) => [...new Set([getCurrentMonth(), ...expenses.map((expense) => expense.date.slice(0, 7))])].sort().reverse();
