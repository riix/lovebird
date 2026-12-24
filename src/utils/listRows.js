import { getCategory } from '../constants/categories.js';
import { formatWon } from './currency.js';
import { formatDay } from './month.js';

// 지출 목록 PDF와 시트 미리보기가 함께 쓰는 표 줄(DESIGN.md 3.29).
// 화면 목록([[날짜, 지출들], ...])을 표의 줄로 바꿔요. 날짜와 하루 합계는 그날 첫 줄에만 보여요.
export const buildListRows = (days, { flat = false, wideDate = false } = {}) => days.flatMap(([, rows]) => {
  // 하루 합계는 화면과 같아요: 나갈 예정은 빼고, 나갈 예정만 있는 날은 그 합계
  const plannedOnly = rows.every((expense) => expense.planned);
  const dayTotal = rows.reduce((sum, expense) => sum + (plannedOnly || !expense.planned ? expense.amount : 0), 0);
  return rows.map((expense, index) => ({
    date: `${wideDate ? `${expense.date.slice(0, 4)}. ` : ''}${formatDay(expense.date)}`,
    startsDay: flat || index === 0,
    memo: expense.merchant,
    category: getCategory(expense.category).label,
    name: expense.name,
    amount: formatWon(expense.amount),
    dayTotal: !flat && index === 0 ? formatWon(dayTotal) : '',
    dayPlanned: plannedOnly,
    planned: Boolean(expense.planned),
    highlighted: Boolean(expense.highlighted),
  }));
});
