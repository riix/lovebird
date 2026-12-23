import Icon from '../layout/Icon.jsx';
import { formatWon } from '../../utils/currency.js';

// 한 달 시트 쓴 돈 카드 아래의 부가 설명(12/23 사용자 '하단에 부가 설명'): 지출 예산 → 남은 고정 지출 → 남은 돈을 문장으로.
// 카드의 남은 돈은 만 원 단위, 여기는 원 단위예요. onEditBudget: 이번 달 내 탭에만. 남은 고정 지출 문장을 누르면 그 목록 시트.
const BudgetNote = ({ isPast, budget, spent, fixed, left, fixedCount, onEditBudget, onOpenFixed }) => {
  const editLabel = budget ? '바꾸기' : '정하기';
  const minus = fixed ? '쓴 돈과 고정 지출을 빼면' : '쓴 돈을 빼면';
  return (
    <div className="budget-note">
      <div className="budget-note-line">
        <p>{budget ? <>한 달 지출 예산은 <b>{formatWon(budget)}</b>이에요.</> : isPast ? '이 달엔 정한 지출 예산이 없었어요.' : '아직 한 달 지출 예산을 안 정했어요.'}</p>
        {onEditBudget && <button type="button" className="text-link pill-link" onClick={onEditBudget} aria-haspopup="dialog" aria-label={`내 지출 예산 ${editLabel}`}>{editLabel}</button>}
      </div>
      {fixedCount > 0 && (
        <button type="button" className="budget-note-line budget-note-fixed" onClick={onOpenFixed} aria-haspopup="dialog">
          <span>고정 지출 {fixedCount}건, <b>{formatWon(fixed)}</b>이 더 나갈 예정이에요.</span>
          <Icon name="chevronRight" size={16} strokeWidth={2.2} />
        </button>
      )}
      {budget > 0 && (
        <p>{left === 0 ? `${minus} 예산에 꼭 맞아요.`
          : left > 0 ? <>{minus} <b className="is-left">{formatWon(left)}</b>이 {isPast ? '남았어요' : '남아요'}.</>
          : <>{minus} 예산을 <b className="is-over">{formatWon(-left)}</b> {isPast ? '넘었어요' : '넘어요'}.</>}</p>
      )}
      {!budget && fixed > 0 && <p>쓴 돈과 더하면 이번 달은 <b>{formatWon(spent + fixed)}</b>이에요.</p>}
    </div>
  );
};

export default BudgetNote;
