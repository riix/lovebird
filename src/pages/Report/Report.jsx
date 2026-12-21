import { useMemo, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import MonthNav from '../../components/common/MonthNav.jsx';
import RollingNumber from '../../components/common/RollingNumber.jsx';
import BudgetSheet from '../../components/report/BudgetSheet.jsx';
import { formatWon, formatWonApprox, formatWonShort } from '../../utils/currency.js';
import { getCurrentMonth, getMonthOptions, localToday, weekdayOf } from '../../utils/month.js';
import { getBudgetFor, getCommentary, getMonthReport } from '../../utils/report.js';

const monthNumber = (month) => Number(month.slice(5));

// 지출 예산(DESIGN.md 3.25): 한 달 지출 예산과 실제 지출을 한 장에 보여줘요.
// 12/21 사용자: 수입은 나중에 따로 관리하기로 하고 이 페이지에서 뺐어요(수입 DB·기록 창은 그대로 둠). 탭 없이 요약 → 해설 → 지출 예산 → 꼬리말.
const Report = ({ expenses, plannedExpenses = [], budgets = [], household, me, partner, profilesById = {}, userId, onAddExpense, onSaveBudget, notify }) => {
  const today = localToday();
  const currentMonth = getCurrentMonth();
  const [month, setMonth] = useState(currentMonth);
  const months = useMemo(() => getMonthOptions(expenses.filter((row) => row.date.slice(0, 7) <= currentMonth)), [expenses, currentMonth]);
  const report = useMemo(() => getMonthReport({ month, today, expenses, plannedExpenses, incomes: [], budgets }), [month, today, expenses, plannedExpenses, budgets]);
  const commentary = useMemo(() => getCommentary(report), [report]);
  const monthName = `${monthNumber(month)}월`;
  const isCurrent = month === currentMonth;
  const [budgetOpen, setBudgetOpen] = useState(false);

  // 머리말 아래 기준 줄: '2026년 12월 · 12월 21일(월) 기준 · 말일까지 10일' / 지난달 '2026년 11월 · 11월 말일 마감'
  const yearMonth = `${month.slice(0, 4)}년 ${monthName}`;
  const basis = report.isPast
    ? `${monthName} 말일 마감`
    : `${monthName} ${Number(today.slice(8))}일(${weekdayOf(today)}) 기준 · ${report.daysLeft ? `말일까지 ${report.daysLeft}일` : '오늘이 말일'}`;

  // 지금 속도로 늘려 계산한 값은 만 원 단위, 나머지(실제 기록)는 원 단위
  const forecast = !report.isPast && !report.early;
  const money = (amount) => (forecast ? formatWonApprox(Math.abs(amount)) : formatWon(Math.abs(amount)));

  const budget = report.budget;
  const gap = report.budgetGap;
  const over = Boolean(budget) && gap < 0;
  // 결론(큰 숫자): 지출 예산과 말일까지 쓸 돈(지난달은 쓴 돈)의 차이
  const conclusionLabel = report.isPast
    ? `지출 예산보다 ${over ? '더 쓴 돈' : '덜 쓴 돈'}`
    : report.early
    ? (over ? '지출 예산을 벌써 넘은 돈' : '지출 예산에서 더 쓸 수 있는 돈')
    : `말일에 지출 예산${over ? '을 넘을 돈' : '에서 남을 돈'}`;
  const compareLabel = report.isPast ? '쓴 돈과 비교' : '쓸 돈 예상과 비교';
  const budgetCompare = !budget ? ''
    : gap === 0 ? (report.isPast ? '꼭 맞게 썼어요' : '꼭 맞을 예정')
    : report.isPast ? `${formatWon(Math.abs(gap))} ${over ? '더 썼어요' : '덜 썼어요'}`
    : `${money(gap)} ${over ? '넘을 예정' : '여유'}`;

  const budgetSetter = budget?.updatedBy ? (budget.updatedBy === userId ? me : profilesById[budget.updatedBy]) : null;
  const budgetSetterName = budgetSetter?.nickname || (budget?.updatedBy ? '탈퇴한 사람' : '');
  const budgetSetterClass = budget?.updatedBy === userId ? '' : budget?.updatedBy && profilesById[budget.updatedBy] ? ' is-partner' : ' is-gone';

  return (
    <AppShell household={household} me={me} partner={partner} onAddExpense={onAddExpense}>
      <div className="dashboard inner-page report-page">
        <header className="page-header report-header">
          <h1>월별 지출 예산</h1>
          <div className="page-header-end"><MonthNav months={months} value={month} onChange={setMonth} /></div>
        </header>
        <p className="report-basis">{yearMonth} · {basis}</p>

        {/* 요약: 지출 예산 · 실제 지출 · 비교를 한눈에(넘으면 빨강 카드) */}
        <section className={`report-overview${over ? ' is-short' : ''}`} aria-labelledby="report-summary-title">
          <div className="report-overview-head">
            <h2 className="report-overview-title" id="report-summary-title">{monthName} 지출 예산</h2>
            {isCurrent && budget && <button type="button" className="report-overview-edit" onClick={() => setBudgetOpen(true)}>바꾸기</button>}
          </div>
          {budget ? (
            <div className="report-conclusion">
              <span>{conclusionLabel}</span>
              <strong key={`${month}-${gap}`}>{(() => {
                // 숫자만 굴리고 '만 원'·'원'은 옆에 작게(한글은 오도미터 칸에 맞지 않아요)
                const [, digits, unit] = money(gap).match(/^([\d,.]+)\s*(.*)$/) || [null, money(gap), ''];
                return <><RollingNumber text={digits} /><small>{unit}</small></>;
              })()}</strong>
            </div>
          ) : (
            <div className="report-conclusion is-empty">
              <span>{isCurrent ? '지출 예산을 정하면 쓸 돈과 비교해 드려요' : `${monthName}엔 정한 지출 예산이 없어요`}</span>
              {isCurrent && <button type="button" className="button-primary report-cta" onClick={() => setBudgetOpen(true)}><Icon name="plus" size={18} />지출 예산 정하기</button>}
            </div>
          )}
          <table className="report-table">
            <tbody>
              <tr>
                <th scope="row">한 달 지출 예산</th>
                <td className={budget ? undefined : 'is-muted'}>{budget ? formatWon(budget.amount) : '정하지 않음'}</td>
              </tr>
              <tr>
                <th scope="row">{report.isPast ? '실제 지출 총액' : '지금까지 실제 지출'}</th>
                <td>{formatWon(report.spent)}</td>
              </tr>
              {!report.isPast && report.plannedFixed > 0 && <tr><th scope="row">남은 고정 지출</th><td>{formatWon(report.plannedFixed)}</td></tr>}
              {!report.isPast && <tr><th scope="row">말일까지 쓸 돈 예상{report.early && <small>달 초라 지금까지 쓴 돈과 남은 고정 지출만</small>}</th><td>{money(report.spend)}</td></tr>}
              {budget && (
                <tr className="report-total">
                  <th scope="row">{compareLabel}</th>
                  <td>{budgetCompare}</td>
                </tr>
              )}
              {budget && !report.isPast && report.daysLeft > 0 && (
                <tr>
                  <th scope="row">남은 {report.daysLeft}일 하루에<small>남은 고정 지출을 뺀 금액</small></th>
                  <td>{report.budgetDaily ? `${formatWonShort(report.budgetDaily)}까지` : '남은 예산 없음'}</td>
                </tr>
              )}
            </tbody>
          </table>
          {budget && (
            <p className="report-overview-note">
              {monthNumber(budget.month)}월부터 같은 금액
              {budgetSetterName && <> · <span className={`expense-person${budgetSetterClass}`}><i aria-hidden="true" />{budgetSetterName}</span>님이 정했어요</>}
            </p>
          )}
        </section>

        {/* 해설: 숫자의 이유와 흐름을 풀어 말해요 */}
        <section className="report-section" aria-labelledby="report-commentary-title">
          <h2 className="report-section-title" id="report-commentary-title">해설</h2>
          <p className="report-commentary">
            {commentary.map((part, index) => (part.strong ? <b key={index}>{part.text}</b> : <span key={index}>{part.text}</span>))}
          </p>
        </section>

        <footer className="dashboard-footer report-footer">
          <span>쓸 돈 예상은 고정 지출은 그대로, 그 밖의 지출은 지금까지의 하루 평균으로 말일까지 늘려 계산해요.</span>
          <span>5일이 지나기 전이나 기록이 3건보다 적으면 지금까지 쓴 돈과 남은 고정 지출만 더해요.</span>
          <span>지출 예산은 정한 달부터 다음 달로 이어지고, 지난달 지출 예산은 바뀌지 않아요. 두 사람 모두 바꿀 수 있어요.</span>
        </footer>
      </div>

      {budgetOpen && (
        <BudgetSheet
          month={currentMonth}
          budget={getBudgetFor(budgets, currentMonth)}
          onClose={() => setBudgetOpen(false)}
          onSave={async (amount) => {
            await onSaveBudget(currentMonth, amount);
            notify(amount ? '지출 예산을 정했어요.' : '지출 예산을 없앴어요.');
          }}
        />
      )}
    </AppShell>
  );
};

export default Report;
