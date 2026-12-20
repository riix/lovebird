const wonFormat = new Intl.NumberFormat('ko-KR');
export const formatCurrency = (amount) => wonFormat.format(amount);

// 금액 입력 칸 값: 0이나 빈 값은 빈칸, 나머지는 '12,000'
export const formatAmountField = (value) => (value ? formatCurrency(Number(value)) : '');

export const formatWon = (amount) => `${formatCurrency(amount)}원`;

// 문장 속 금액: 1만 원 이상이면 '8만 원', '8만 2천 원', '8만 2,500원'처럼 읽기 쉽게.
export const formatWonShort = (amount) => {
  const value = Math.round(amount);
  if (value < 10000) return formatWon(value);
  const man = Math.floor(value / 10000);
  const rest = value % 10000;
  const head = `${formatCurrency(man)}만`;
  if (!rest) return `${head} 원`;
  if (rest % 1000 === 0) return `${head} ${rest / 1000}천 원`;
  return `${head} ${formatCurrency(rest)}원`;
};

// 대략 금액: '98만 원'처럼 만 원 단위로 반올림(1만 원 미만은 그대로).
// 1억 원 이상은 '1.2억 원'.
export const formatWonApprox = (amount) => {
  if (amount < 10000) return formatWon(Math.round(amount));
  if (amount < 100000000) return `${formatCurrency(Math.round(amount / 10000))}만 원`;
  return `${Math.round(amount / 10000000) / 10}억 원`;
};
