import { formatWon, formatWonApprox, formatWonShort } from './currency.js';

// 지출 예산 페이지(DESIGN.md 3.25)의 숫자와 해설 문장.
const daysInMonth = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
const sum = (rows) => rows.reduce((total, row) => total + row.amount, 0);

// 그 달에 적용되는 예산: 그 달 이전(포함) 줄 중 가장 최근 것. amount가 비면 예산 없음.
export const getBudgetFor = (budgets, month) => {
  let found = null;
  budgets.forEach((row) => { if (row.month <= month) found = row; });
  return found && found.amount ? found : null;
};

// 지금 속도를 알 만큼 지났는지(대시보드 '이번 달 예상'과 같은 기준): 5일 이상, 기록 3건 이상, 말일 전.
const MIN_DAYS = 5;
const MIN_ROWS = 3;

// month: 'YYYY-MM'. plannedExpenses: 이번 달 남은 고정 지출(나갈 예정). today: 'YYYY-MM-DD'.
export const getMonthReport = ({ month, today, expenses, plannedExpenses, budgets }) => {
  const todayMonth = today.slice(0, 7);
  const isPast = month < todayMonth;
  const totalDays = daysInMonth(month);
  const elapsedDays = isPast ? totalDays : Number(today.slice(8));
  const daysLeft = isPast ? 0 : totalDays - elapsedDays;

  const spentRows = expenses.filter((row) => row.date.startsWith(month));
  const spent = sum(spentRows);
  const fixedSpent = sum(spentRows.filter((row) => row.recurringId));
  const plannedFixed = isPast ? 0 : sum(plannedExpenses.filter((row) => row.date.startsWith(month)));

  // 말일까지 쓸 돈: 고정 지출은 정확한 금액, 그 밖의 지출만 하루 평균으로 늘려요.
  const paced = !isPast && elapsedDays >= MIN_DAYS && spentRows.length >= MIN_ROWS && elapsedDays < totalDays;
  const early = !isPast && !paced;
  const spend = isPast ? spent
    : paced ? fixedSpent + plannedFixed + Math.round(((spent - fixedSpent) / elapsedDays) * totalDays)
    : spent + plannedFixed;

  // 지출 예산: 말일까지 쓸 돈(지난달은 쓴 돈)과 비교해요. budgetGap > 0이면 예산 안, < 0이면 넘음.
  // budgetDaily: 남은 날 동안 하루에 쓸 수 있는 돈(그 밖의 지출 몫, 남은 고정 지출은 미리 빼요).
  const budget = getBudgetFor(budgets, month);
  const budgetLeft = budget && !isPast ? budget.amount - spent - plannedFixed : null;
  return {
    month, isPast, early, daysLeft, elapsedDays, totalDays,
    // committed: 쓴 돈 + 남은 고정 지출(정해진 지출). trendExtra: 지금 속도로 그 밖의 지출을 더 쓸 예상(달 초·지난달은 0).
    spent, plannedFixed, committed: spent + plannedFixed, trendExtra: paced ? Math.max(0, spend - spent - plannedFixed) : 0, spend,
    budget, budgetGap: budget ? budget.amount - spend : null,
    budgetLeft,
    budgetDaily: budget && !isPast && daysLeft > 0 && budgetLeft > 0 ? Math.floor(budgetLeft / daysLeft / 1000) * 1000 : null,
  };
};

// 예상 금액은 만 원 단위, 지난달(확정)은 원 단위.
export const reportMoney = (report, amount) => (report.isPast ? formatWon(Math.abs(amount)) : formatWonApprox(Math.abs(amount)));

// 해설 문장: [{ text, strong }] 조각들. 금액만 굵게 보여요.
// 12/21 사용자: 지출 예산만 말해요(쓴 돈 → 남은 고정 지출 → 예산에서 남은 돈·하루 금액). 추이는 getTrendCommentary로 따로.
export const getCommentary = (report) => {
  const m = (amount) => ({ text: reportMoney(report, amount), strong: true });
  const t = (text) => ({ text });
  const monthName = `${Number(report.month.slice(5))}월`;
  const parts = [];
  const { budget, budgetGap, spent, plannedFixed } = report;

  if (report.isPast) {
    if (!spent) parts.push(t(`${monthName}엔 적은 지출이 없어요.`));
    else parts.push(t(`${monthName}엔 `), m(spent), t('을 썼어요.'));
    if (!budget) parts.push(t(' 이 달엔 정한 지출 예산이 없었어요.'));
    else if (budgetGap > 0) parts.push(t(' 지출 예산 '), m(budget.amount), t('보다 '), m(budgetGap), t(' 덜 쓴 달이에요.'));
    else if (budgetGap < 0) parts.push(t(' 지출 예산 '), m(budget.amount), t('보다 '), m(budgetGap), t(' 더 쓴 달이에요.'));
    else parts.push(t(' 지출 예산에 꼭 맞게 쓴 달이에요.'));
    return parts;
  }

  // 12/21 사용자: 추이는 단순 참고용 → 여기선 정해진 지출(쓴 돈 + 남은 고정 지출)만 말해요.
  // 1) 정해진 지출
  if (spent) parts.push(t('이번 달은 지금까지 '), m(spent), t(plannedFixed ? '을 썼고, ' : '을 썼어요.'));
  else parts.push(t(plannedFixed ? '이번 달은 아직 적은 지출이 없고, ' : '이번 달은 아직 적은 지출이 없어요.'));
  if (plannedFixed) parts.push(t('고정 지출 '), m(plannedFixed), t('이 더 나갈 예정이에요.'));

  // 2) 지출 예산에서 남은 돈 + 하루 금액
  if (budget) {
    const left = report.budgetLeft;
    if (left >= 0) parts.push(t(' 지출 예산 '), m(budget.amount), t('에서 '), m(left), t('이 남았어요.'));
    else parts.push(t(' 정해진 지출만으로 지출 예산 '), m(budget.amount), t('을 '), m(left), t(' 넘었어요.'));
  } else {
    parts.push(t(' 지출 예산을 정하면 얼마나 남았는지 알려 드려요.'));
  }

  return parts;
};

// 전망 해설(단순 참고용, 12/21 사용자 '해설도 따로'): 전망 카드 안에서만 보여요. 남은 날 하루 금액 + 지금 속도로 본 말일 예상. 지난달은 빈 배열.
export const getTrendCommentary = (report) => {
  if (report.isPast) return [];
  const m = (amount) => ({ text: reportMoney(report, amount), strong: true });
  const t = (text) => ({ text });
  const parts = [];
  // 남은 날 하루 금액(12/21 사용자: 전망 영역으로)
  if (report.budget && report.daysLeft > 0) {
    if (report.budgetDaily) parts.push(t(`남은 ${report.daysLeft}일 동안 하루 `), { text: formatWonShort(report.budgetDaily), strong: true }, t('까지 쓸 수 있어요. '));
    else parts.push(t('남은 고정 지출까지 더하면 쓸 수 있는 예산이 없어요. '));
  }
  if (report.early) return parts;
  parts.push(t('지금 속도로 쓰면 말일까지 '), m(report.spend), t('쯤 쓸 것 같아요.'));
  if (report.budget && report.budgetGap >= 0) parts.push(t(' 그래도 지출 예산에서 '), m(report.budgetGap), t(' 여유가 있어요.'));
  else if (report.budget) parts.push(t(' 이대로면 지출 예산을 '), m(report.budgetGap), t(' 넘을 수 있어요.'));
  return parts;
};

// 지출 예산 시트의 참고 숫자(12/21 사용자 '지출 예산 입력 시트에 참고 자료'): 기록에서 바로 계산해요.
// month: 이번 달 'YYYY-MM'. months: 지난 3개월 중 기록 있는 달(최근 순), average: 2달 이상일 때만,
// fixed: 켜진 고정 지출 한 달 합(다음 달 나갈 예정 합), forecast: 이번 달 말일까지 쓸 돈 예상(달 초면 null).
const shiftMonth = (month, delta) => {
  const date = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
};
export const getBudgetReference = ({ month, expenses, plannedExpenses = [], report }) => {
  const months = [1, 2, 3]
    .map((back) => shiftMonth(month, -back))
    .map((key) => ({ month: key, amount: sum(expenses.filter((row) => row.date.startsWith(key))) }))
    .filter((row) => row.amount > 0);
  const average = months.length >= 2 ? Math.round(sum(months) / months.length) : null;
  const nextMonth = shiftMonth(month, 1);
  const fixed = sum(plannedExpenses.filter((row) => row.date.startsWith(nextMonth)));
  const forecast = report && !report.isPast && !report.early ? report.spend : null;
  return { months, average, fixed: fixed || null, forecast, hasAny: months.length > 0 || fixed > 0 || forecast != null };
};
