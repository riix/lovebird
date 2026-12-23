import Icon from '../layout/Icon.jsx';
import { formatWon } from '../../utils/currency.js';
import { getBudgetLeft, signOf } from '../../utils/report.js';

// 계산표(12/21 사용자 '계산 순서대로'): 예산 − 쓴 돈 − 남은 고정 지출 = 예산에서 남은 돈. 대시보드 '해설 보기'(합친 금액)와 한 달 시트 카드(그 탭의 금액)에서 써요.
// 예산이 없으면 쓴 돈 + 남은 고정 지출 = 정해진 지출. 지난달은 고정 지출 줄이 없어요(예산도 없으면 더하고 뺄 것이 없어 결과 줄도 없어요).
// 시트에서만: emptyBudget=예산이 없을 때 예산 줄에 보여 줄 말, budgetAction='바꾸기', onOpenFixed=남은 고정 지출을 누르면 여는 시트.
const BudgetCalc = ({ report, emptyBudget, budgetAction, onOpenFixed }) => {
  const { budget, isPast } = report;
  if (!budget && isPast && !emptyBudget) return null;
  const left = getBudgetLeft(report);
  const minus = budget ? '−' : '';
  return (
    <table className="report-table is-calc budget-calc">
      <tbody>
        {(budget || emptyBudget) && (
          <tr>
            <th scope="row"><span className="calc-op" /><span className="budget-calc-label">한 달 지출 예산{budgetAction}</span></th>
            <td className={budget ? '' : 'is-muted'}>{budget ? formatWon(budget.amount) : emptyBudget}</td>
          </tr>
        )}
        <tr><th scope="row"><span className="calc-op">{minus}</span>{isPast ? '쓴 돈' : '지금까지 쓴 돈'}</th><td>{formatWon(report.spent)}</td></tr>
        {!isPast && (
          <tr>
            <th scope="row"><span className="calc-op">{minus || '+'}</span>{onOpenFixed
              ? <button type="button" className="calc-link" onClick={onOpenFixed} aria-haspopup="dialog">남은 고정 지출<Icon name="chevronRight" size={14} strokeWidth={2.2} /></button>
              : '남은 고정 지출'}</th>
            <td>{formatWon(report.plannedFixed)}</td>
          </tr>
        )}
        {(budget || !isPast) && (
          <tr className="report-total">
            <th scope="row"><span className="calc-op">=</span>{!budget ? '정해진 지출' : left < 0 ? '예산을 넘은 돈' : '예산에서 남은 돈'}</th>
            <td className={!budget ? '' : left < 0 ? 'is-short' : 'is-left'}>{budget ? `${signOf(left)}${formatWon(Math.abs(left))}` : formatWon(report.committed)}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
};

export default BudgetCalc;
