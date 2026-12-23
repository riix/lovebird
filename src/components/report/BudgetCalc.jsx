import { formatWon } from '../../utils/currency.js';
import { getBudgetLeft, signOf } from '../../utils/report.js';

// 합친 계산(대시보드 '해설 보기' 안, 12/23 사용자 '각자 금액이 아닌 합친 금액'): 예산 − 쓴 돈 − 남은 고정 지출 = 예산에서 남은 돈.
// 예산이 없으면 쓴 돈 + 남은 고정 지출 = 정해진 지출. 지난달은 고정 지출 줄이 없어요(예산도 없으면 뺄 것이 없어 표를 안 보여요).
const BudgetCalc = ({ report }) => {
  const { budget, isPast } = report;
  if (!budget && isPast) return null;
  const left = getBudgetLeft(report);
  const rows = [
    budget && ['', '한 달 지출 예산', budget.amount],
    [budget ? '−' : '', isPast ? '쓴 돈' : '지금까지 쓴 돈', report.spent],
    !isPast && [budget ? '−' : '+', '남은 고정 지출', report.plannedFixed],
  ].filter(Boolean);
  return (
    <table className="report-table is-calc budget-calc">
      <tbody>
        {rows.map(([op, label, amount]) => <tr key={label}><th scope="row"><span className="calc-op">{op}</span>{label}</th><td>{formatWon(amount)}</td></tr>)}
        <tr className="report-total">
          <th scope="row"><span className="calc-op">=</span>{!budget ? '정해진 지출' : left < 0 ? '예산을 넘은 돈' : '예산에서 남은 돈'}</th>
          <td className={!budget ? '' : left < 0 ? 'is-short' : 'is-left'}>{budget ? `${signOf(left)}${formatWon(Math.abs(left))}` : formatWon(report.committed)}</td>
        </tr>
      </tbody>
    </table>
  );
};

export default BudgetCalc;
