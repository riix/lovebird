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

export const getPreviousMonth = () => {
  const now = new Date();
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, '0')}`;
};

// 지난달(또는 더 오래된 기록 달)부터 이번 달(또는 가장 최근 기록 달)까지 빠짐없이, 최신순.
// 지난달은 기록이 없어도 넣어서 지난달 날짜를 골라 지출을 기록할 수 있게 해요.
// 중간에 기록 없는 달도 넣어야 달력 줄과 월 이동이 끊기지 않아요.
export const getMonthOptions = (expenses) => {
  const recorded = [getPreviousMonth(), getCurrentMonth(), ...expenses.map((expense) => expense.date.slice(0, 7))].sort();
  const result = [];
  let [year, month] = recorded[0].split('-').map(Number);
  const last = recorded[recorded.length - 1];
  for (let value = recorded[0]; value <= last; ) {
    result.push(value);
    month += 1;
    if (month > 12) { month = 1; year += 1; }
    value = `${year}-${String(month).padStart(2, '0')}`;
  }
  return result.reverse();
};
