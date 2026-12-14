export const formatCurrency = (amount) =>
  new Intl.NumberFormat('ko-KR').format(amount);

export const formatWon = (amount) => `${formatCurrency(amount)}원`;
