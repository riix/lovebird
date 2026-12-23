import Icon from '../layout/Icon.jsx';
import { formatWon } from '../../utils/currency.js';
import { signOf } from '../../utils/report.js';

// 한 달 시트 쓴 돈 카드 아래의 부가 설명(12/23 사용자 '하단에 부가 설명' → '문장 말고 간략하게'): 한 달 예산 → 남은 고정 지출 → 남은 돈.
// 금액은 원 단위. onEditBudget: 이번 달 내 탭에만. 남은 고정 지출 줄을 누르면 그 목록 시트.
const BudgetNote = ({ isPast, budget, fixed, left, fixedCount, onEditBudget, onOpenFixed }) => {
  const editLabel = budget ? '바꾸기' : '정하기';
  return (
    <div className="budget-note">
      <div className="budget-note-line">
        <span>한 달 예산</span>
        {onEditBudget && <button type="button" className="text-link pill-link" onClick={onEditBudget} aria-haspopup="dialog" aria-label={`내 지출 예산 ${editLabel}`}>{editLabel}</button>}
        {budget ? <b>{formatWon(budget)}</b> : <b className="is-empty">{isPast ? '없음' : '아직 안 정했어요'}</b>}
      </div>
      {fixedCount > 0 && (
        <button type="button" className="budget-note-line budget-note-fixed" onClick={onOpenFixed} aria-haspopup="dialog">
          <span>남은 고정 지출 {fixedCount}건</span>
          <Icon name="chevronRight" size={14} strokeWidth={2.2} />
          <b>{formatWon(fixed)}</b>
        </button>
      )}
      {budget > 0 && (
        <div className="budget-note-line">
          <span>{left < 0 ? '넘은 돈' : '남은 돈'}</span>
          <b className={left < 0 ? 'is-over' : 'is-left'}>{signOf(left)}{formatWon(Math.abs(left))}</b>
        </div>
      )}
    </div>
  );
};

export default BudgetNote;
