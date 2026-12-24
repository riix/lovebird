import { getCategory } from '../constants/categories.js';
import { formatWon } from './currency.js';
import { weekdayOf } from './month.js';

// 종이 맨 위 제목은 '잉꼬 · 우리집 지출 내역 · 2026년 12월'. '잉꼬'만 초록이라 제목과 나눠 써요.
export const LIST_BRAND = '잉꼬';

// 지출 목록 PDF와 시트 미리보기가 함께 쓰는 표 줄(DESIGN.md 3.29).
// 화면 목록([[날짜, 지출들], ...])을 표의 줄로 바꿔요. 날짜는 그날 첫 줄에만 보여요(고액순은 줄마다).
// 날짜는 두 줄: date '12.24', weekday '(목)'. 여러 달을 찾은 결과(wideDate)는 '2026.12.24'.
// 누적 합계는 나갈 예정을 빼고 쌓아요. 최신순(newestFirst)은 날짜순으로 쌓아서 맨 윗줄이 전체 합계예요.
export const buildListRows = (days, { flat = false, newestFirst = false, wideDate = false } = {}) => {
  const rows = days.flatMap(([, expenses]) => expenses.map((expense, index) => ({ expense, startsDay: flat || index === 0 })));
  const totals = new Map();
  let running = 0;
  (newestFirst ? [...rows].reverse() : rows).forEach((row) => {
    if (row.expense.planned) return;
    running += row.expense.amount;
    totals.set(row, formatWon(running));
  });
  return rows.map((row) => {
    const { expense, startsDay } = row;
    return {
      date: expense.date.split('-').slice(wideDate ? 0 : 1).map(Number).join('.'),
      weekday: `(${weekdayOf(expense.date)})`,
      startsDay,
      memo: expense.merchant,
      visit: expense.visit ? `· ${expense.visit}번째` : '',
      category: getCategory(expense.category).label,
      name: expense.name,
      amount: formatWon(expense.amount),
      runningTotal: totals.get(row) || '',
      planned: Boolean(expense.planned),
      highlighted: Boolean(expense.highlighted),
    };
  });
};
