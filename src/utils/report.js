import { SAVABLE_EXAMPLES, SAVABLE_LABEL } from '../constants/categories.js';
import { getSavableTotal } from './expenseStats.js';
import { shiftMonth } from './month.js';
import { formatWon, formatWonApprox, formatWonShort } from './currency.js';

// 지출 예산(대시보드 예산 줄·한 달 시트, DESIGN.md 3.25·3.26)의 숫자와 해설 문장.
const daysInMonth = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();
const sum = (rows) => rows.reduce((total, row) => total + row.amount, 0);

// 그 달에 적용되는 예산: 그 달 이전(포함) 줄 중 가장 최근 것. amount가 비면 예산 없음.
export const getBudgetFor = (budgets, month) => {
  let found = null;
  budgets.forEach((row) => { if (row.month <= month) found = row; });
  return found && found.amount ? found : null;
};

// 아낄 수 있는 지출(DESIGN.md 3.34): 그 달 합계와 지난달 한 달 합계
const getSavable = (expenses, month) => ({ amount: getSavableTotal(expenses, month), previous: getSavableTotal(expenses, shiftMonth(month, -1)) });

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
    savable: getSavable(expenses, month),
    budget, budgetGap: budget ? budget.amount - spend : null,
    budgetLeft,
    budgetDaily: budget && !isPast && daysLeft > 0 && budgetLeft > 0 ? Math.floor(budgetLeft / daysLeft / 1000) * 1000 : null,
  };
};

// 남은 돈 부호(12/23 사용자 '양수 기호는 빼고 음수는 표시'): 남으면 금액만, 넘으면 −
export const signOf = (amount) => (amount < 0 ? '−' : '');

// 예산에서 남은 돈(합계). 이번 달: 예산 − 쓴 돈 − 남은 고정 지출, 지난달: 예산 − 쓴 돈. 예산이 없으면 null.
export const getBudgetLeft = (report) => (report.budget ? (report.isPast ? report.budgetGap : report.budgetLeft) : null);

// 예산 중 쓴 비율(%, 각자 칸과 한 달 시트의 막대). 조금이라도 썼으면 1% 이상, 넘으면 100보다 커요. 예산이 없으면 null.
export const getSpentPercent = (spent, budget) => (budget ? Math.max(spent > 0 ? 1 : 0, Math.round((spent / budget) * 100)) : null);

// 사람 id → 적은 예산. 칸을 나누기 전 예산(합계 하나)은 정한 사람 칸으로 봐요(DB와 같음).
export const getMemberAmounts = (budget) => {
  if (!budget) return {};
  return budget.memberAmounts || (budget.updatedBy ? { [budget.updatedBy]: budget.amount } : {});
};

// 각자 몫(한 달 시트의 각자 탭·대시보드 각자 칸): 예산=각자 적은 칸, 쓴 돈=기록한 사람, 고정 지출=등록한 사람. 예산을 안 적었으면 left는 null.
export const getBudgetPeople = ({ report, members, expenses, plannedExpenses }) => {
  const amounts = getMemberAmounts(report.budget);
  const mine = (rows, id) => sum(rows.filter((row) => row.userId === id && row.date.startsWith(report.month)));
  return members.map((member) => {
    const budget = amounts[member.id] || 0;
    const spent = mine(expenses, member.id);
    const fixed = report.isPast ? 0 : mine(plannedExpenses, member.id);
    const savable = getSavable(expenses.filter((row) => row.userId === member.id), report.month);
    return { ...member, budget, spent, fixed, savable, left: budget ? budget - spent - fixed : null };
  });
};

// 함께 보는 report(대시보드 예산 줄·지출 풀이·뉴스티커, 한 달 시트의 '함께'): 지금 함께 쓰는 사람이 모두 예산을 정했을 때만 예산을 담아요(12/25 사용자).
// 한 사람 예산만으로 둘이 쓴 돈과 견주면 금방 넘은 것처럼 보여서예요. 혼자 쓰면 내 예산만 있으면 돼요.
// budgetPartial: 둘 중 한 사람만 정한 달. 각자 몫(people)에는 그 사람 예산이 그대로 있어요.
export const getSharedReport = (report, people) => {
  if (people.every((person) => person.budget)) return report;
  return { ...report, budget: null, budgetGap: null, budgetLeft: null, budgetDaily: null, budgetPartial: people.some((person) => person.budget) };
};

// 한 사람 몫만 담은 report: 계산표(BudgetCalc)와 해설(getCommentary)을 그 사람 금액으로 보여 줄 때 써요(한 달 시트의 각자 탭).
export const getPersonReport = (report, { budget, spent, fixed, savable, left }) => ({
  ...report,
  budget: budget ? { amount: budget } : null,
  budgetPartial: false,
  spent,
  savable,
  plannedFixed: fixed,
  committed: spent + fixed,
  budgetLeft: report.isPast ? null : left,
  budgetGap: report.isPast ? left : null,
});

// 예상 금액은 만 원 단위, 지난달(확정)은 원 단위.
export const reportMoney = (report, amount) => (report.isPast ? formatWon(Math.abs(amount)) : formatWonApprox(Math.abs(amount)));

// 해설의 마지막 문장: 아낄 수 있는 지출. 지난달과는 다른 화면처럼 한 달 전체로 견줘요(12/23 사용자 '월별로 비교'):
// 이번 달은 아직 안 끝나서 지난달 한 달 금액만 알려 주고, 끝난 달은 차이를 말해요. 쓴 게 없으면 문장도 없어요.
const getSavableParts = ({ isPast, savable }, m, t) => {
  const { amount, previous } = savable;
  if (!amount) return [];
  const head = [t(` 쓴 돈 중 ${SAVABLE_EXAMPLES} ${SAVABLE_LABEL}은 `), m(amount)];
  if (!previous) return [...head, t('이에요.')];
  if (!isPast) return [...head, t('이고, 지난달엔 모두 '), m(previous), t('이었어요.')];
  if (amount === previous) return [...head, t('으로, 그 전달과 같아요.')];
  return [...head, t('으로, 그 전달보다 '), m(amount - previous), t(amount > previous ? ' 늘었어요.' : ' 줄었어요.')];
};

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
    if (!budget) parts.push(t(report.budgetPartial ? ' 이 달엔 한 사람만 지출 예산을 정했어요.' : ' 이 달엔 정한 지출 예산이 없었어요.'));
    else if (budgetGap > 0) parts.push(t(' 지출 예산 '), m(budget.amount), t('보다 '), m(budgetGap), t(' 덜 쓴 달이에요.'));
    else if (budgetGap < 0) parts.push(t(' 지출 예산 '), m(budget.amount), t('보다 '), m(budgetGap), t(' 더 쓴 달이에요.'));
    else parts.push(t(' 지출 예산에 꼭 맞게 쓴 달이에요.'));
    return [...parts, ...getSavableParts(report, m, t)];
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
    parts.push(t(`${report.budgetPartial ? ' 두 사람 모두' : ''} 지출 예산을 정하면 얼마나 남았는지 알려 드려요.`));
  }

  return [...parts, ...getSavableParts(report, m, t)];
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

// 지출 예산 시트의 참고 문장(12/21 사용자): 지난달 쓴 돈과 그중 고정비(고정 지출로 자동 기록된 것)·비고정비.
export const getBudgetReference = ({ month, expenses }) => {
  const lastMonth = shiftMonth(month, -1);
  const lastRows = expenses.filter((row) => row.date.startsWith(lastMonth));
  const total = sum(lastRows);
  const fixed = sum(lastRows.filter((row) => row.recurringId));
  return { last: total > 0 ? { month: lastMonth, total, fixed, variable: total - fixed } : null };
};
