import Icon from '../layout/Icon.jsx';
import { formatWon } from '../../utils/currency.js';
import { getBudgetLeft, signOf } from '../../utils/report.js';

// 계산표(12/21 사용자 '계산 순서대로'): 예산 − 쓴 돈 − 남은 고정 지출 = 예산에서 남은 돈. 대시보드 '지출 풀이 보기'(합친 금액)와 한 달 시트 카드(그 탭의 금액, 아래 두 줄만)에서 써요.
// 예산이 없으면 쓴 돈 + 남은 고정 지출 = 정해진 지출. 지난달은 고정 지출 줄이 없어요(예산도 없으면 더하고 뺄 것이 없어 결과 줄도 없어요).
// 시트에서만: restOnly=예산은 카드 위 줄, 쓴 돈은 카드의 큰 금액에 있어 그 뒤 계산(남은 고정 지출 → 결과)만(12/23 사용자 '중복이므로 제거').
// onOpenFixed=남은 고정 지출을 누르면 여는 시트(두 곳 모두, 12/25 사용자). 남은 게 없으면 넘기지 않아 글자로만 보여요.
// 대시보드에서만: onEditBudget=이번 달 예산 금액 바로 오른쪽 알약 '수정'(안 정했으면 예산 줄을 두고 '정하기', 12/25 사용자). 표는 합친 금액이지만 바꾸는 건 내 예산이에요.
const BudgetCalc = ({ report, restOnly = false, onOpenFixed, onEditBudget }) => {
  const { budget, isPast } = report;
  if (!budget && isPast) return null;
  const left = getBudgetLeft(report);
  const minus = budget ? '−' : '';
  const editLabel = budget ? '수정' : '정하기';
  return (
    <table className="report-table is-calc budget-calc">
      <tbody>
        {!restOnly && (budget || onEditBudget) && (
          <tr>
            <th scope="row"><span className="calc-op" />한 달 지출 예산</th>
            <td className="calc-budget">
              {budget && <b>{formatWon(budget.amount)}</b>}{' '}
              {onEditBudget && <button type="button" className="text-link pill-link calc-edit" onClick={onEditBudget} aria-haspopup="dialog" aria-label={`내 지출 예산 ${editLabel}`}>{editLabel}</button>}
            </td>
          </tr>
        )}
        {!restOnly && <tr><th scope="row"><span className="calc-op">{minus}</span>{isPast ? '쓴 돈' : '지금까지 쓴 돈'}</th><td>{formatWon(report.spent)}</td></tr>}
        {!isPast && (
          <tr>
            <th scope="row"><span className="calc-op">{minus || '+'}</span>{onOpenFixed
              ? <button type="button" className="calc-link" onClick={onOpenFixed} aria-haspopup="dialog">남은 고정 지출<Icon name="chevronRight" size={14} strokeWidth={2.2} /></button>
              : '남은 고정 지출'}</th>
            <td>{formatWon(report.plannedFixed)}</td>
          </tr>
        )}
        <tr className="report-total">
          <th scope="row"><span className="calc-op">=</span>{!budget ? '정해진 지출' : left < 0 ? '예산을 넘은 돈' : '예산에서 남은 돈'}</th>
          <td className={!budget ? '' : left < 0 ? 'is-short' : 'is-left'}>{budget ? `${signOf(left)}${formatWon(Math.abs(left))}` : formatWon(report.committed)}</td>
        </tr>
      </tbody>
    </table>
  );
};

export default BudgetCalc;
