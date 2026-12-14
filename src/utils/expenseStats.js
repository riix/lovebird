export const getExpenseStats = (expenses, month) => {
  const currentMonth = expenses.filter((expense) => expense.date.startsWith(month));
  const total = currentMonth.reduce((sum, expense) => sum + expense.amount, 0);
  const people = currentMonth.reduce((result, expense) => {
    result[expense.person] = (result[expense.person] || 0) + expense.amount;
    return result;
  }, {});
  const categories = currentMonth.reduce((result, expense) => {
    result[expense.category] = (result[expense.category] || 0) + expense.amount;
    return result;
  }, {});

  return { total, people, categories, expenses: currentMonth };
};
