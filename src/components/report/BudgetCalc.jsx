import Icon from '../layout/Icon.jsx';
import { formatWon } from '../../utils/currency.js';
import { signOf } from '../../utils/report.js';

// 계산 순서대로(12/21 사용자): 한 달 지출 예산 − 쓴 돈 − 남은 고정 지출 = 예산에서 남은 돈. 한 달 시트의 탭마다, 그리고 대시보드 '해설 보기'(합친 금액만)에서 써요.
// 예산이 없으면 쓴 돈 + 남은 고정 지출 = 정해진 지출. 지난달은 고정 지출 줄이 없어요(예산도 없으면 더하고 뺄 것이 없어 결과 줄도 없어요).
// emptyBudget: 예산이 없을 때도 예산 줄에 보여 줄 말. budgetAction: 예산 이름 옆 '바꾸기'. onOpenFixed: 남은 고정 지출을 누르면 여는 시트.
const BudgetCalc = ({ isPast, budget, spent, fixed, left, emptyBudget, budgetAction, onOpenFixed }) => {
  const minus = budget ? '−' : '';
  return (
    <table className="report-table is-calc budget-calc">
      <tbody>
        {(budget > 0 || emptyBudget) && (
          <tr>
            <th scope="row"><span className="calc-op" /><span className="budget-calc-label">한 달 지출 예산{budgetAction}</span></th>
            <td className={budget ? '' : 'is-muted'}>{budget ? formatWon(budget) : emptyBudget}</td>
          </tr>
        )}
        <tr><th scope="row"><span className="calc-op">{minus}</span>{isPast ? '쓴 돈' : '지금까지 쓴 돈'}</th><td>{formatWon(spent)}</td></tr>
        {!isPast && (
          <tr>
            <th scope="row"><span className="calc-op">{minus || '+'}</span>{onOpenFixed
              ? <button type="button" className="calc-link" onClick={onOpenFixed} aria-haspopup="dialog">남은 고정 지출<Icon name="chevronRight" size={14} strokeWidth={2.4} /></button>
              : '남은 고정 지출'}</th>
            <td>{formatWon(fixed)}</td>
          </tr>
        )}
        {(budget > 0 || !isPast) && (
          <tr className="report-total">
            <th scope="row"><span className="calc-op">=</span>{!budget ? '정해진 지출' : left < 0 ? '예산을 넘은 돈' : '예산에서 남은 돈'}</th>
            <td className={!budget ? '' : left < 0 ? 'is-short' : 'is-left'}>{budget ? `${signOf(left)}${formatWon(Math.abs(left))}` : formatWon(spent + fixed)}</td>
          </tr>
        )}
      </tbody>
    </table>
  );
};

export default BudgetCalc;
