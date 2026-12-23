import { useMemo } from 'react';
import BudgetCalc from './BudgetCalc.jsx';
import Commentary from './Commentary.jsx';
import { getCommentary } from '../../utils/report.js';

// 한 달 시트 쓴 돈 카드 아래: 대시보드 '해설 보기'와 같은 계산표 → 해설 문장을 그 탭의 금액으로(12/23 사용자 '각자의 카드에 이 내용으로').
// report: 합쳐서는 getMonthReport, 각자는 getPersonReport. onEditBudget: 이번 달 내 탭에만. onOpenFixed: 남은 고정 지출이 있을 때만.
const BudgetNote = ({ report, onEditBudget, onOpenFixed }) => {
  const parts = useMemo(() => getCommentary(report), [report]);
  const editLabel = report.budget ? '바꾸기' : '정하기';
  return (
    <div className="budget-note">
      <BudgetCalc
        report={report}
        emptyBudget={report.isPast ? '없음' : '아직 안 정했어요'}
        budgetAction={onEditBudget && <button type="button" className="text-link pill-link" onClick={onEditBudget} aria-haspopup="dialog" aria-label={`내 지출 예산 ${editLabel}`}>{editLabel}</button>}
        onOpenFixed={onOpenFixed}
      />
      <Commentary parts={parts} />
    </div>
  );
};

export default BudgetNote;
