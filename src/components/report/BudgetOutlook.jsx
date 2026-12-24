import { useMemo } from 'react';
import Commentary from './Commentary.jsx';
import { formatWon, formatWonApprox, formatWonShort } from '../../utils/currency.js';
import { tip } from '../../utils/tooltip.js';
import { getTrendCommentary } from '../../utils/report.js';

// 전망 숫자 + 어떻게 계산했는지 한 줄(PC 툴팁, DESIGN.md 3.28). 키보드로도 볼 수 있게 포커스를 받아요.
const Figure = ({ how, children }) => <span className="has-tip" tabIndex={0} {...tip(how)}>{children}</span>;

// 전망(단순 참고용, 12/21 사용자): 표 → 전망 문장. 대시보드 '지출 풀이 보기'의 맨 아래에 있어요(12/23 사용자 '전망표도 대시보드에'). 지난달은 없어요.
const BudgetOutlook = ({ report }) => {
  const { budget, daysLeft, early } = report;
  const commentary = useMemo(() => getTrendCommentary(report), [report]);
  // 지금 속도로 늘려 계산한 값은 만 원 단위, 나머지(실제 기록)는 원 단위
  const money = (amount) => (early ? formatWon(Math.abs(amount)) : formatWonApprox(Math.abs(amount)));
  const gap = report.budgetGap;
  if (report.isPast) return null;
  return (
    <section className="budget-outlook" aria-labelledby="budget-outlook-title">
      <h3 id="budget-outlook-title">지출 미리보기</h3>
      {/* 남은 날 하루 금액은 달 초에도 보여요 */}
      {(!early || (budget && daysLeft > 0)) && (
        <div className="report-box">
          <table className="report-table">
            <tbody>
              {budget && daysLeft > 0 && (
                <tr>
                  <th scope="row">남은 {daysLeft}일 하루에<small>예산에서 남은 돈 ÷ 남은 날</small></th>
                  <td>{report.budgetDaily ? <Figure how={`${formatWon(report.budgetLeft)} ÷ ${daysLeft}일, 천 원 아래는 버렸어요`}>{formatWonShort(report.budgetDaily)}까지</Figure> : '남은 예산 없음'}</td>
                </tr>
              )}
              {!early && (
                <>
                  <tr><th scope="row">그 밖의 지출 더 쓸 예상<small>하루 평균 × 남은 {daysLeft}일</small></th><td><Figure how={`하루 평균 ${formatWon(Math.round(report.trendExtra / daysLeft))} × ${daysLeft}일 (고정 지출 빼고)`}>+{money(report.trendExtra)}</Figure></td></tr>
                  <tr><th scope="row">말일까지 쓸 돈 예상</th><td><Figure how={`쓴 돈 ${formatWonApprox(report.spent)}${report.plannedFixed ? ` + 남은 고정 지출 ${formatWonApprox(report.plannedFixed)}` : ''} + 더 쓸 예상 ${formatWonApprox(report.trendExtra)}`}>{money(report.spend)}</Figure></td></tr>
                  {budget && <tr><th scope="row">지출 예산과 비교</th><td><Figure how={`지출 예산 ${formatWonApprox(budget.amount)} − 말일까지 쓸 돈 예상 ${formatWonApprox(report.spend)}`}>{gap === 0 ? '꼭 맞을 예정' : `${money(gap)} ${gap < 0 ? '넘을 예정' : '여유'}`}</Figure></td></tr>}
                </>
              )}
            </tbody>
          </table>
        </div>
      )}
      {early && <p className="budget-outlook-empty">아직 달 초라 쓰는 속도로 미리 보기 어려워요. 5일이 지나고 기록이 3건 넘게 쌓이면 보여 드려요.</p>}
      {commentary.length > 0 && <Commentary parts={commentary} />}
    </section>
  );
};

export default BudgetOutlook;
