import { formatWon, formatWonApprox, formatWonShort } from './currency.js';

// 지출 예산 페이지(DESIGN.md 3.25)의 숫자와 해설 문장. 수입 값은 나중에 수입을 따로 관리할 때 쓰려고 남겨 둬요.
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
export const getMonthReport = ({ month, today, expenses, plannedExpenses, incomes = [], plannedIncomes = [], budgets }) => {
  const todayMonth = today.slice(0, 7);
  const isPast = month < todayMonth;
  const totalDays = daysInMonth(month);
  const elapsedDays = isPast ? totalDays : Number(today.slice(8));
  const daysLeft = isPast ? 0 : totalDays - elapsedDays;

  // 고정 수입(주수입 반복) 중 이번 달 아직 안 들어온 것도 들어올 수입에 넣어요.
  const monthPlanned = isPast ? [] : plannedIncomes.filter((row) => row.date.startsWith(month));
  const monthIncomes = [...incomes.filter((row) => row.date.startsWith(month)), ...monthPlanned];
  const plannedMain = sum(monthPlanned);
  const mainIncome = sum(monthIncomes.filter((row) => row.kind === 'main'));
  const extraIncome = sum(monthIncomes.filter((row) => row.kind === 'extra'));
  const income = mainIncome + extraIncome;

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
    mainIncome, plannedMain, extraIncome, income, hasIncome: monthIncomes.length > 0,
    spent, plannedFixed, spend, remain: income - spend,
    budget, budgetGap: budget ? budget.amount - spend : null,
    budgetLeft,
    budgetDaily: budget && !isPast && daysLeft > 0 && budgetLeft > 0 ? Math.floor(budgetLeft / daysLeft / 1000) * 1000 : null,
    hasAnything: monthIncomes.length > 0 || spentRows.length > 0 || plannedFixed > 0,
  };
};

// 예상 금액은 만 원 단위, 지난달(확정)은 원 단위.
export const reportMoney = (report, amount) => (report.isPast ? formatWon(Math.abs(amount)) : formatWonApprox(Math.abs(amount)));

// 해설 문장: [{ text, strong }] 조각들. 금액만 굵게 보여요.
// 12/21 사용자: 수입은 이 페이지에서 빼고 지출 예산만 말해요(쓴 돈 → 남은 고정 지출 → 말일까지 예상 → 지출 예산과 비교).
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

  // 1) 지금까지 쓴 돈과 남은 고정 지출
  if (spent) parts.push(t('이번 달은 지금까지 '), m(spent), t(plannedFixed ? '을 썼고, ' : '을 썼어요. '));
  else parts.push(t(plannedFixed ? '이번 달은 아직 적은 지출이 없고, ' : '이번 달은 아직 적은 지출이 없어요. '));
  if (plannedFixed) parts.push(t('고정 지출 '), m(plannedFixed), t('이 더 나갈 예정이에요. '));

  // 2) 말일까지 쓸 돈
  if (report.early) parts.push(t('아직 달 초라 쓰는 속도를 알기 어려워서 지금까지 쓴 돈과 남은 고정 지출만 봐요.'));
  else parts.push(t('지금 속도로 쓰면 말일까지 '), m(report.spend), t('쯤 쓸 것 같아요.'));

  // 3) 지출 예산과 비교
  if (!budget) {
    parts.push(t(' 지출 예산을 정하면 넘을지 남을지 알려 드려요.'));
    return parts;
  }
  if (report.early) {
    if (budgetGap >= 0) parts.push(t(' 지출 예산 '), m(budget.amount), t(' 중 '), m(budgetGap), t('을 더 쓸 수 있어요.'));
    else parts.push(t(' 지출 예산 '), m(budget.amount), t('을 벌써 '), m(budgetGap), t(' 넘었어요.'));
  } else if (budgetGap >= 0) {
    parts.push(t(' 지출 예산 '), m(budget.amount), t('과 비교하면 '), m(budgetGap), t(' 덜 쓸 예정이에요.'));
  } else {
    parts.push(t(' 지출 예산 '), m(budget.amount), t('과 비교하면 '), m(budgetGap), t(' 넘을 예정이에요.'));
  }
  if (report.daysLeft > 0) {
    if (report.budgetDaily) parts.push(t(` 남은 ${report.daysLeft}일 동안 하루 `), { text: formatWonShort(report.budgetDaily), strong: true }, t(budgetGap < 0 ? ' 안으로 쓰면 지킬 수 있어요.' : '까지 쓸 수 있어요.'));
    else parts.push(t(' 남은 고정 지출만으로도 지출 예산을 넘어요.'));
  }
  return parts;
};
