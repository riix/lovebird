export const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const monthFormat = new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', timeZone: 'UTC' });
export const formatMonth = (value) => monthFormat.format(new Date(`${value}-01T00:00:00Z`));

// 같은 해면 "12월", 다른 해면 "2025년 12월"
export const formatShortMonth = (value) => {
  const monthNumber = Number(value.slice(5));
  return value.slice(0, 4) === getCurrentMonth().slice(0, 4) ? `${monthNumber}월` : `${value.slice(0, 4)}년 ${monthNumber}월`;
};

// 'YYYY-MM'에서 delta달 뒤(음수면 앞)
export const shiftMonth = (month, delta) => {
  const date = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
};

// 이번 달의 다음 달('2026-12' → '2027-01')
export const getNextMonth = () => {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`;
};

// 아직 오지 않은 달(다음 달 미리 보기)인지
export const isFutureMonth = (month) => month > getCurrentMonth();

// 오늘(기기 시간) YYYY-MM-DD
export const localToday = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

// 대시보드·지출 내역에서 고를 수 있는 날짜: 기록이 있는 가장 이른 날 ~ 가장 늦은 날.
// 오늘은 늘 포함해요(기록이 없어도 이번 달과 오늘은 보여야 해요).
export const getDataDateRange = (expenses) => {
  const today = localToday();
  const dates = expenses.map((expense) => expense.date);
  return dates.reduce((range, date) => ({
    min: date < range.min ? date : range.min,
    max: date > range.max ? date : range.max,
  }), { min: today, max: today });
};

// getDataDateRange의 달을 빠짐없이, 최신순. 중간에 기록 없는 달도 넣어야 달력 줄과 월 이동이 끊기지 않아요.
// withNextMonth: 고정 지출이 있으면 다음 달(예정만 보는 달)까지 열어요. 그 뒤 달은 열지 않아요.
export const getMonthOptions = (expenses, { withNextMonth = false } = {}) => {
  const range = getDataDateRange(expenses);
  const result = [];
  let [year, month] = range.min.slice(0, 7).split('-').map(Number);
  const last = range.max.slice(0, 7);
  for (let value = range.min.slice(0, 7); value <= last; ) {
    result.push(value);
    month += 1;
    if (month > 12) { month = 1; year += 1; }
    value = `${year}-${String(month).padStart(2, '0')}`;
  }
  if (withNextMonth && !result.includes(getNextMonth())) result.push(getNextMonth());
  return result.reverse();
};

// 'YYYY-MM'의 말일 'YYYY-MM-DD'
export const lastDayOf = (monthValue) => {
  const [year, month] = monthValue.split('-').map(Number);
  return `${monthValue}-${String(new Date(year, month, 0).getDate()).padStart(2, '0')}`;
};

// 지출 기록 날짜로 고를 수 있는 범위: 두 달 전 달의 1일 ~ 이번 달 말일(오늘 12/16이면 10/1 ~ 12/31).
export const getExpenseDateRange = () => {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  return {
    min: `${first.getFullYear()}-${String(first.getMonth() + 1).padStart(2, '0')}-01`,
    max: lastDayOf(getCurrentMonth()),
  };
};

// 고른 달(YYYY-MM)에서 새 지출 창을 열 때의 기본 날짜: 그 달의 오늘과 같은 일(없는 날이면 말일).
// 기록할 수 없는 달(두 달 전보다 이르거나 다음 달)이면 오늘이에요.
export const getDefaultExpenseDate = (monthValue) => {
  const today = localToday();
  const last = lastDayOf(monthValue);
  const sameDay = `${monthValue}-${today.slice(8)}`;
  const date = sameDay > last ? last : sameDay;
  const { min, max } = getExpenseDateRange();
  return date >= min && date <= max ? date : today;
};

export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
// 'YYYY-MM-DD'의 요일 글자('일'~'토')
export const weekdayOf = (date) => WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
// 숫자로 쓰는 날짜는 모두 점으로 붙이고 괄호 앞은 한 칸 띄워요(DESIGN.md 4장): '12.16'
export const formatMonthDot = (date) => `${Number(date.slice(5, 7))}.${Number(date.slice(8, 10))}`;
// '12.16 (수)'
export const formatDay = (date) => `${formatMonthDot(date)} (${weekdayOf(date)})`;
// '2026.12.16 (수)'
export const formatFullDay = (date) => `${date.slice(0, 4)}.${formatDay(date)}`;
