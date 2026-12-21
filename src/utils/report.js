import { formatWon, formatWonApprox, formatWonShort } from './currency.js';

// 수입/지출 결산(DESIGN.md 3.25)의 숫자와 해설 문장.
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
export const getMonthReport = ({ month, today, expenses, plannedExpenses, incomes, plannedIncomes = [], budgets }) => {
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

  const budget = getBudgetFor(budgets, month);
  return {
    month, isPast, early, daysLeft, elapsedDays, totalDays,
    mainIncome, plannedMain, extraIncome, income, hasIncome: monthIncomes.length > 0,
    spent, plannedFixed, spend, remain: income - spend,
    budget, budgetGap: budget ? income - budget.amount : null,
    hasAnything: monthIncomes.length > 0 || spentRows.length > 0 || plannedFixed > 0,
  };
};

// 예상 금액은 만 원 단위, 지난달(확정)은 원 단위.
export const reportMoney = (report, amount) => (report.isPast ? formatWon(Math.abs(amount)) : formatWonApprox(Math.abs(amount)));

// 해설 문장: [{ text, strong }] 조각들. 금액만 굵게 보여요.
export const getCommentary = (report) => {
  const m = (amount) => ({ text: reportMoney(report, amount), strong: true });
  const t = (text) => ({ text });
  const monthName = `${Number(report.month.slice(5))}월`;
  const parts = [];
  const { mainIncome, extraIncome, income, budget, budgetGap, remain } = report;

  if (!report.hasIncome) {
    if (report.isPast) {
      parts.push(t(`${monthName}엔 적어 둔 수입이 없어요. `));
      if (report.spent) parts.push(t('그 달에 '), m(report.spent), t('을 썼어요.'));
      return parts;
    }
    parts.push(t('수입을 아직 적지 않아서 남을 돈을 계산할 수 없어요. '));
    if (report.spent) parts.push(t('지금까지 '), m(report.spent), t(report.plannedFixed ? '을 썼고, ' : '을 썼어요. '));
    if (report.plannedFixed) parts.push(t('고정 지출 '), m(report.plannedFixed), t('이 더 나갈 예정이에요. '));
    parts.push(t('주수입을 적으면 바로 계산해 드려요.'));
    return parts;
  }

  // 1) 들어온 돈의 흐름
  const head = report.isPast ? `${monthName}엔 ` : '이번 달은 ';
  if (mainIncome && extraIncome) {
    parts.push(t(`${head}주수입 `), m(mainIncome), t('에 추가 수입 '), m(extraIncome), t('이 더해져 '));
    if (report.isPast) parts.push(m(income), t('이 들어왔어요. '));
    else parts.push(t('말일까지 '), m(income), t('이 들어올 예정이에요. '));
  } else if (mainIncome) {
    parts.push(t(`${head}주수입 `), m(mainIncome), t(report.isPast ? '이 들어왔어요. ' : '이 들어올 예정이에요. '));
  } else {
    parts.push(t(`${head}추가 수입 `), m(extraIncome), t('이 들어왔어요. '));
  }

  if (report.plannedMain) parts.push(t('그중 '), m(report.plannedMain), t('은 아직 들어오기 전인 고정 수입이에요. '));

  // 2) 예산과 비교 + 3) 남을 돈
  if (report.isPast) {
    parts.push(m(report.spent), t('을 써서 '), m(remain), t(remain >= 0 ? '이 남았어요.' : '이 모자랐어요.'));
    if (budget) {
      if (budgetGap > 0) parts.push(t(' 예산보다 '), m(budgetGap), t(' 여유가 있던 달이에요.'));
      else if (budgetGap < 0) parts.push(t(' 예산보다 '), m(budgetGap), t(' 적게 들어온 달이에요.'));
      else parts.push(t(' 예산과 꼭 맞게 들어온 달이에요.'));
    }
    return parts;
  }

  if (budget) {
    if (budgetGap > 0) parts.push(t('예산보다 '), m(budgetGap), t(' 여유가 있고, '));
    else if (budgetGap < 0) parts.push(t('예산보다 '), m(budgetGap), t(' 적게 들어와서 조금 아껴 써야 하는 달이에요. '));
    else parts.push(t('예산과 꼭 같고, '));
  }
  if (report.early) {
    parts.push(t('아직 달 초라 쓰는 속도를 알기 어려워요. 지금까지 쓴 돈'));
    if (report.plannedFixed) parts.push(t('과 남은 고정 지출'));
    parts.push(t('만 빼면 '), m(remain), t(remain >= 0 ? '이 남아요.' : '이 모자라요.'));
    return parts;
  }
  if (remain >= 0) {
    parts.push(t('지금 속도로 쓰면 말일에 '), m(remain), t('이 남아요.'));
  } else {
    parts.push(t('지금 속도로 쓰면 말일에 '), m(remain), t('쯤 모자랄 것 같아요.'));
    if (report.daysLeft > 0) {
      const perDay = Math.ceil(-remain / report.daysLeft / 1000) * 1000;
      parts.push(t(` 남은 ${report.daysLeft}일 동안 하루 `), { text: formatWonShort(perDay), strong: true }, t('씩 덜 쓰면 맞출 수 있어요.'));
    }
  }
  return parts;
};

