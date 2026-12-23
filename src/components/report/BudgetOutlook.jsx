import { useMemo } from 'react';
import Commentary from './Commentary.jsx';
import { formatWon, formatWonApprox, formatWonShort } from '../../utils/currency.js';
import { getTrendCommentary } from '../../utils/report.js';

// 전망(단순 참고용, 12/21 사용자)과 계산 안내. 두 사람 합계 기준이라 한 달 시트의 '합쳐서' 맨 아래에만 있어요. 지난달은 전망 없이 안내만.
const BudgetOutlook = ({ report }) => {
  const { budget, daysLeft, early, isPast } = report;
  const commentary = useMemo(() => getTrendCommentary(report), [report]);
  // 지금 속도로 늘려 계산한 값은 만 원 단위, 나머지(실제 기록)는 원 단위
  const money = (amount) => (early ? formatWon(Math.abs(amount)) : formatWonApprox(Math.abs(amount)));
  const gap = report.budgetGap;
  return (
    <>
      {!isPast && (
        <section className="report-section report-trend" aria-labelledby="report-trend-title">
          <h3 className="report-section-title" id="report-trend-title">전망</h3>
          {/* 남은 날 하루 금액은 달 초에도 보여요 */}
          {(!early || (budget && daysLeft > 0)) && (
            <table className="report-table">
              <tbody>
                {budget && daysLeft > 0 && (
                  <tr>
                    <th scope="row">남은 {daysLeft}일 하루에<small>예산에서 남은 돈 ÷ 남은 날</small></th>
                    <td>{report.budgetDaily ? `${formatWonShort(report.budgetDaily)}까지` : '남은 예산 없음'}</td>
                  </tr>
                )}
                {!early && (
                  <>
                    <tr><th scope="row">그 밖의 지출 더 쓸 예상<small>하루 평균 × 남은 {daysLeft}일</small></th><td>+{money(report.trendExtra)}</td></tr>
                    <tr><th scope="row">말일까지 쓸 돈 예상</th><td>{money(report.spend)}</td></tr>
                    {budget && <tr><th scope="row">지출 예산과 비교</th><td>{gap === 0 ? '꼭 맞을 예정' : `${money(gap)} ${gap < 0 ? '넘을 예정' : '여유'}`}</td></tr>}
                  </>
                )}
              </tbody>
            </table>
          )}
          {early && <p className="report-trend-empty">아직 달 초라 쓰는 속도로 전망하기 어려워요. 5일이 지나고 기록이 3건 넘게 쌓이면 보여 드려요.</p>}
          {commentary.length > 0 && <Commentary parts={commentary} className="report-trend-commentary" />}
        </section>
      )}
      <footer className="report-footer">
        <span>쓸 돈 예상은 고정 지출은 그대로, 그 밖의 지출은 지금까지의 하루 평균으로 말일까지 늘려 계산해요.</span>
        <span>5일이 지나기 전이나 기록이 3건보다 적으면 지금까지 쓴 돈과 남은 고정 지출만 더해요.</span>
        <span>지출 예산은 정한 달부터 다음 달로 이어지고, 지난달 지출 예산은 바뀌지 않아요. 두 사람이 각자 자기 몫만 적고 바꿔요.</span>
      </footer>
    </>
  );
};

export default BudgetOutlook;
