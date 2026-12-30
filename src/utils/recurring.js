const pad = (value) => String(value).padStart(2, '0');

// 그 달의 반복일. 29~31일이 없는 달은 말일이에요(서버 자동 기록과 같은 규칙).
export const getRecurringDate = (month, day) => {
  const [year, monthNumber] = month.split('-').map(Number);
  const lastDay = new Date(year, monthNumber, 0).getDate();
  return `${month}-${pad(Math.min(day, lastDay))}`;
};

// 반복일 순서, 같은 날이면 금액 큰 순
export const byRecurringDate = (a, b) => a.date.localeCompare(b.date) || b.amount - a.amount;

// 고정 지출 규칙으로 그 달에 나갈 예정 항목을 만들어요(지출 목록과 같은 모양, planned: true).
// 금액·메모·카테고리는 규칙 값 = 가장 최근 반복 항목의 값이에요. 이미 그 달까지 기록한 규칙은 빼요.
// 반복일 순서(같은 날이면 금액 큰 순)로 돌려줘요. after(YYYY-MM-DD)를 주면 그 날 뒤의 반복일만 남겨요.
export const getPlannedExpenses = (rules, month, { currentUserId, profilesById = {}, after = '' } = {}) => rules
  .filter((rule) => !rule.lastMonth || rule.lastMonth < month)
  .map((rule) => {
    const isMine = rule.userId === currentUserId;
    return {
      id: `planned-${rule.id}-${month}`,
      planned: true,
      userId: rule.userId,
      person: isMine ? 'me' : 'partner',
      name: profilesById[rule.userId]?.nickname || (isMine ? '나' : '상대방'),
      memo: rule.memo,
      merchant: rule.merchant,
      detailLabel: rule.detailLabel,
      subcategory: rule.subcategory,
      amount: rule.amount,
      category: rule.category,
      categoryLabel: rule.categoryLabel,
      date: getRecurringDate(month, rule.day),
      time: '',
      recurringId: rule.id,
      recurring: { ...rule, isLatest: false },
    };
  })
  .filter((expense) => expense.date > after)
  .sort(byRecurringDate);
