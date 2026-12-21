import { useMemo, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import MonthNav from '../../components/common/MonthNav.jsx';
import RollingNumber from '../../components/common/RollingNumber.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import IncomeDialog from '../../components/report/IncomeDialog.jsx';
import BudgetSheet from '../../components/report/BudgetSheet.jsx';
import { formatCurrency, formatWon, formatWonApprox, formatWonShort } from '../../utils/currency.js';
import { getCurrentMonth, getExpenseDateRange, getMonthOptions, formatDay, lastDayOf, localToday, weekdayOf } from '../../utils/month.js';
import { getBudgetFor, getCommentary, getMonthReport } from '../../utils/report.js';
import { friendlyMessage } from '../../utils/errors.js';

const monthNumber = (month) => Number(month.slice(5));

// 수입/지출 결산(DESIGN.md 3.25): 한 달을 보고서 한 장처럼 보여줘요.
// 요약(수입·지출 예산·실제 지출·결산 한눈에) → 해설 → 1 수입 기록 → 2 지출 예산·실제 지출 → 3 결산 → 꼬리말(12/21 사용자 순서). 다음 달 미리 보기는 없어요(수입 예정이 아직 없어서).
const Report = ({ expenses, plannedExpenses = [], incomes = [], plannedIncomes = [], budgets = [], household, me, partner, profilesById = {}, userId, onAddExpense, onSaveIncome, onDeleteIncome, onStopIncomeRule, onSaveBudget, notify }) => {
  const today = localToday();
  const currentMonth = getCurrentMonth();
  const [month, setMonth] = useState(currentMonth);
  const months = useMemo(() => getMonthOptions([...expenses, ...incomes].filter((row) => row.date.slice(0, 7) <= currentMonth)), [expenses, incomes, currentMonth]);
  const report = useMemo(() => getMonthReport({ month, today, expenses, plannedExpenses, incomes, plannedIncomes, budgets }), [month, today, expenses, plannedExpenses, incomes, plannedIncomes, budgets]);
  const commentary = useMemo(() => getCommentary(report), [report]);
  const monthName = `${monthNumber(month)}월`;
  const isCurrent = month === currentMonth;

  // 들어올 예정(고정 수입)도 날짜 자리에 흐리게 끼워요.
  const monthIncomes = useMemo(() => [...incomes, ...(month === currentMonth ? plannedIncomes : [])]
    .filter((row) => row.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)), [incomes, plannedIncomes, month, currentMonth]);

  // 수입 기록 창: 이번 달이면 오늘, 지난달이면 그 달 말일(기록할 수 있는 날만)
  const dateRange = getExpenseDateRange();
  const canRecord = lastDayOf(month) >= dateRange.min;
  const [incomeDialog, setIncomeDialog] = useState(null); // { income?, kind? }
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [stopTarget, setStopTarget] = useState(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const openNewIncome = (kind = 'main') => setIncomeDialog({ kind, date: isCurrent ? today : lastDayOf(month) });

  const confirmDelete = async () => {
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await onDeleteIncome(target.id);
      notify('수입 기록을 지웠어요.');
    } catch (err) {
      notify(friendlyMessage(err.message));
    }
  };

  const confirmStop = async () => {
    const target = stopTarget;
    setStopTarget(null);
    try {
      await onStopIncomeRule(target.recurringId);
      notify('다음 달부터 고정 수입을 기록하지 않아요.');
    } catch (err) {
      notify(friendlyMessage(err.message));
    }
  };

  // 머리말 아래 기준 줄: '2026년 12월 · 12월 21일(월) 기준 · 말일까지 10일' / 지난달 '2026년 11월 · 11월 말일 마감'
  const yearMonth = `${month.slice(0, 4)}년 ${monthName}`;
  const basis = report.isPast
    ? `${monthName} 말일 마감`
    : `${monthName} ${Number(today.slice(8))}일(${weekdayOf(today)}) 기준 · ${report.daysLeft ? `말일까지 ${report.daysLeft}일` : '오늘이 말일'}`;

  // 요약: 결론 한 줄(큰 숫자) + 네 줄 표. 수입을 안 적었으면 모자라다고 하지 않아요.
  const short = report.hasIncome && report.remain < 0;
  const summaryLabel = report.isPast
    ? `${monthName}에 ${short ? '모자란 돈' : '남은 돈'}`
    : report.early
    ? `지금까지 기준 ${short ? '모자랄 돈' : '남을 돈'}`
    : `${monthName} 말일에 ${short ? '모자랄 돈' : '남을 돈'}`;
  const settleLabel = short ? (report.isPast ? '모자란 돈' : '모자랄 돈') : (report.isPast ? '남은 돈' : '남을 돈');
  // 지금 속도로 늘려 계산한 값은 만 원 단위, 나머지(실제 기록)는 원 단위
  const forecast = !report.isPast && !report.early;
  const money = (amount) => (forecast ? formatWonApprox(Math.abs(amount)) : formatWon(Math.abs(amount)));
  const incomeSub = [report.mainIncome && `주수입 ${formatWonApprox(report.mainIncome)}${report.plannedMain ? `(예정 ${formatWonApprox(report.plannedMain).replace(' 원', '')})` : ''}`, report.extraIncome && `추가 ${formatWonApprox(report.extraIncome)}`].filter(Boolean).join(' · ');
  const spendSub = report.isPast ? '' : [`지금까지 ${formatWonApprox(report.spent)}`, report.plannedFixed && `고정 ${formatWonApprox(report.plannedFixed)} 더`].filter(Boolean).join(' · ');

  // 지출 예산과 말일까지 쓸 돈(지난달은 쓴 돈) 비교: '14만 원 넘을 예정' / '36만 원 여유'
  const gap = report.budgetGap;
  const budgetCompare = !report.budget ? ''
    : gap === 0 ? (report.isPast ? '꼭 맞게 썼어요' : '꼭 맞을 예정')
    : report.isPast ? `${formatWon(Math.abs(gap))} ${gap < 0 ? '더 썼어요' : '덜 썼어요'}`
    : `${money(gap)} ${gap < 0 ? '넘을 예정' : '여유'}`;

  // 2 지출 예산
  const budget = report.budget;
  const budgetSetter = budget?.updatedBy ? (budget.updatedBy === userId ? me : profilesById[budget.updatedBy]) : null;
  const budgetSetterName = budgetSetter?.nickname || (budget?.updatedBy ? '탈퇴한 사람' : '');
  const budgetSetterClass = budget?.updatedBy === userId ? '' : budget?.updatedBy && profilesById[budget.updatedBy] ? ' is-partner' : ' is-gone';

  const totalIncome = report.mainIncome + report.extraIncome;
  const mainShare = totalIncome ? Math.round((report.mainIncome / totalIncome) * 100) : 0;

  return (
    <AppShell household={household} me={me} partner={partner} onAddExpense={onAddExpense}>
      <div className="dashboard inner-page report-page">
        <header className="page-header report-header">
          <h1>월별 수입/지출 결산</h1>
          <div className="page-header-end"><MonthNav months={months} value={month} onChange={setMonth} /></div>
        </header>
        <p className="report-basis">{yearMonth} · {basis}</p>

        {/* 요약: 수입 · 지출 예산 · 실제 지출 · 결산을 한눈에(DESIGN.md 3.25) */}
        <section className={`report-overview${report.hasIncome && short ? ' is-short' : ''}`} aria-labelledby="report-summary-title">
          <h2 className="report-overview-title" id="report-summary-title">{monthName} 요약</h2>
          {report.hasIncome ? (
            <div className={`report-conclusion${short ? ' is-short' : ''}`}>
              <span>{summaryLabel}</span>
              <strong key={`${month}-${report.remain}`}>{(() => {
                // 숫자만 굴리고 '만 원'·'원'은 옆에 작게(한글은 오도미터 칸에 맞지 않아요)
                const [, digits, unit] = money(report.remain).match(/^([\d,.]+)\s*(.*)$/) || [null, money(report.remain), ''];
                return <><RollingNumber text={digits} /><small>{unit}</small></>;
              })()}</strong>
            </div>
          ) : (
            <div className="report-conclusion is-empty">
              <span>{report.isPast ? `${monthName}엔 적어 둔 수입이 없어요` : '수입을 적으면 남을 돈을 계산해 드려요'}</span>
              {canRecord && <button type="button" className="button-primary report-cta" onClick={() => openNewIncome('main')}><Icon name="plus" size={18} />주수입 기록하기</button>}
            </div>
          )}
          <table className="report-table">
            <tbody>
              <tr>
                <th scope="row"><span className="report-index">1</span>{report.isPast ? '들어온 수입' : '들어올 수입'}</th>
                <td>{report.hasIncome ? formatWon(report.income) : '—'}</td>
              </tr>
              <tr>
                <th scope="row"><span className="report-index">2</span>지출 예산{budget && <small>{budgetCompare}</small>}</th>
                <td className={budget ? undefined : 'is-muted'}>{budget ? formatWon(budget.amount) : '정하지 않음'}</td>
              </tr>
              <tr>
                <th scope="row"><span className="report-index">2</span>실제 지출 총액{!report.isPast && <small>말일까지 {money(report.spend)} 예상</small>}</th>
                <td>{formatWon(report.spent)}</td>
              </tr>
              <tr className="report-total">
                <th scope="row"><span className="report-index">3</span>결산 · {settleLabel}</th>
                <td className={!report.hasIncome ? 'is-muted' : short ? 'is-short' : 'is-left'}>{report.hasIncome ? `${short ? '−' : ''}${money(report.remain)}` : '—'}</td>
              </tr>
            </tbody>
          </table>
        </section>

        {/* 해설: 요약 바로 아래에서 숫자의 이유와 흐름을 풀어 말해요 */}
        <section className="report-section" aria-labelledby="report-commentary-title">
          <h2 className="report-section-title" id="report-commentary-title">해설</h2>
          <p className="report-commentary">
            {commentary.map((part, index) => (part.strong ? <b key={index}>{part.text}</b> : <span key={index}>{part.text}</span>))}
          </p>
        </section>

        {/* 1 수입 기록 */}
        <section className="report-section" aria-labelledby="report-income-title">
          <div className="report-section-head">
            <h2 className="report-section-title" id="report-income-title"><i>1</i>수입 기록</h2>
            {canRecord && <button type="button" className="text-link" onClick={() => openNewIncome(report.mainIncome ? 'extra' : 'main')}><Icon name="plus" size={16} strokeWidth={2.2} />수입 기록</button>}
          </div>
          {monthIncomes.length > 0 ? (
            <>
              <div className="income-split" aria-label={`주수입 ${formatWon(report.mainIncome)}, 추가수입 ${formatWon(report.extraIncome)}`}>
                <div className="income-split-bar" aria-hidden="true"><span style={{ width: `${mainShare}%` }} /></div>
                <div className="income-split-legend" aria-hidden="true">
                  <span className="is-main"><i />주수입 {formatWon(report.mainIncome)}</span>
                  <span className="is-extra"><i />추가수입 {formatWon(report.extraIncome)}</span>
                </div>
              </div>
              <div className="income-rows">
                {monthIncomes.map((income) => (
                  <article key={income.id} className={`history-row income-row${income.person === 'partner' ? ' is-partner' : income.person === 'gone' ? ' is-gone' : ''}${income.planned ? ' is-planned' : ''}`}>
                    <span className={`category-mark income-mark is-${income.kind}`}><Icon name={income.kind === 'extra' ? 'gift' : 'wallet'} size={19} /></span>
                    <div className="expense-main">
                      <div className="expense-title"><b>{income.title}</b>{income.recurring && <span className="income-repeat" role="img" aria-label="고정 수입"><Icon name="repeat" size={14} strokeWidth={2} /></span>}</div>
                      <span>
                        <span className="expense-person"><i aria-hidden="true" />{income.name}</span>
                        {income.planned ? <> · 들어올 예정</> : income.memo && <> · {income.kindLabel}</>}
                        {' '}<time className="expense-time">{formatDay(income.date)}</time>
                      </span>
                    </div>
                    <div className="expense-side">
                      <b className="expense-amount income-amount">+{formatCurrency(income.amount)}<small>원</small></b>
                      {income.planned && (
                        <div className="row-actions">
                          <button type="button" onClick={() => setStopTarget(income)} aria-label={`${income.title} 반복 끄기`}>반복 끄기</button>
                        </div>
                      )}
                      {!income.planned && income.person === 'me' && (
                        <div className="row-actions">
                          <button type="button" onClick={() => setIncomeDialog({ income })} aria-label={`${income.title} 수정`}>수정</button>
                          <button type="button" onClick={() => setDeleteTarget(income)} aria-label={`${income.title} 삭제`}>삭제</button>
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <p className="report-empty-line">{monthName}에 적은 수입이 없어요.</p>
          )}
        </section>

        {/* 2 지출 예산 · 실제 지출 총액 */}
        <section className="report-section" aria-labelledby="report-budget-title">
          <div className="report-section-head">
            <h2 className="report-section-title" id="report-budget-title"><i>2</i>지출 예산 · 실제 지출</h2>
            {isCurrent && budget && <button type="button" className="text-link" onClick={() => setBudgetOpen(true)}>바꾸기</button>}
          </div>
          <table className="report-table">
            <tbody>
              <tr><th scope="row">{report.isPast ? '실제 지출 총액' : '지금까지 실제 지출'}</th><td>{formatWon(report.spent)}</td></tr>
              {!report.isPast && report.plannedFixed > 0 && <tr><th scope="row">남은 고정 지출</th><td>{formatWon(report.plannedFixed)}</td></tr>}
              {!report.isPast && <tr><th scope="row">말일까지 쓸 돈 예상{report.early && <small>달 초라 지금까지 쓴 돈과 남은 고정 지출만</small>}</th><td>{money(report.spend)}</td></tr>}
              {budget && (
                <>
                  <tr className="report-subtotal"><th scope="row">한 달 지출 예산</th><td>{formatWon(budget.amount)}</td></tr>
                  <tr>
                    <th scope="row">{report.isPast ? '실제 지출과 비교' : '쓸 돈 예상과 비교'}</th>
                    <td className={gap < 0 ? 'is-short' : 'is-left'}>{budgetCompare}</td>
                  </tr>
                  {!report.isPast && report.daysLeft > 0 && (
                    <tr>
                      <th scope="row">남은 {report.daysLeft}일 하루에<small>남은 고정 지출을 뺀 금액</small></th>
                      <td className={report.budgetDaily ? undefined : 'is-short'}>{report.budgetDaily ? `${formatWonShort(report.budgetDaily)}까지` : '남은 예산 없음'}</td>
                    </tr>
                  )}
                </>
              )}
            </tbody>
          </table>
          {budget ? (
            <p className="report-note">
              {monthNumber(budget.month)}월부터 같은 금액
              {budgetSetterName && <> · <span className={`expense-person${budgetSetterClass}`}><i aria-hidden="true" />{budgetSetterName}</span>님이 정했어요</>}
            </p>
          ) : isCurrent ? (
            <div className="report-empty">
              <p>지출 예산을 정하면 쓸 돈과 비교해 드려요.</p>
              <button type="button" className="button-secondary" onClick={() => setBudgetOpen(true)}>지출 예산 정하기</button>
            </div>
          ) : (
            <p className="report-empty-line">이 달엔 정한 지출 예산이 없어요.</p>
          )}
        </section>

        {/* 3 결산: 수입 − 지출 = 남을 돈 */}
        <section className="report-section" aria-labelledby="report-settle-title">
          <h2 className="report-section-title" id="report-settle-title"><i>3</i>결산</h2>
          <table className="report-table">
            <tbody>
              <tr>
                <th scope="row">{report.isPast ? '들어온 수입' : '들어올 수입'}{incomeSub && <small>{incomeSub}</small>}</th>
                <td>{report.hasIncome ? formatWon(report.income) : '—'}</td>
              </tr>
              <tr>
                <th scope="row">{report.isPast ? '− 쓴 돈' : '− 쓸 돈 예상'}{spendSub && <small>{spendSub}</small>}</th>
                <td>{report.isPast ? formatWon(report.spent) : money(report.spend)}</td>
              </tr>
              <tr className="report-total">
                <th scope="row">{settleLabel}</th>
                <td className={!report.hasIncome ? 'is-muted' : short ? 'is-short' : 'is-left'}>{report.hasIncome ? `${short ? '−' : ''}${money(report.remain)}` : '수입을 적으면 계산해요'}</td>
              </tr>
            </tbody>
          </table>
        </section>

        <footer className="dashboard-footer report-footer">
          <span>쓸 돈 예상은 고정 지출은 그대로, 그 밖의 지출은 지금까지의 하루 평균으로 말일까지 늘려 계산해요.</span>
          <span>5일이 지나기 전이나 기록이 3건보다 적으면 지금까지 쓴 돈과 남은 고정 지출만 빼요.</span>
          <span>지출 예산은 정한 달부터 다음 달로 이어지고, 지난달 지출 예산은 바뀌지 않아요.</span>
          <span>수입은 적은 사람만 고치거나 지울 수 있어요.</span>
          <span><span className="footer-icon" role="img" aria-label="↻"><Icon name="repeat" size={12} strokeWidth={2} /></span> 표시는 매달 들어오는 고정 수입이에요. 반복일 새벽에 자동으로 기록되고, 그 전엔 흐린 &apos;들어올 예정&apos;으로 들어올 수입에 넣어요.</span>
        </footer>
      </div>

      {incomeDialog && (
        <IncomeDialog
          income={incomeDialog.income}
          defaultKind={incomeDialog.kind}
          defaultDate={incomeDialog.date}
          onClose={() => setIncomeDialog(null)}
          onSave={async (values) => {
            const caughtUp = await onSaveIncome(values, incomeDialog.income);
            const head = incomeDialog.income ? '수입 기록을 고쳤어요.' : '수입을 기록했어요.';
            notify(caughtUp ? `${head} 지난 반복일 ${caughtUp}건도 기록했어요.` : head);
          }}
        />
      )}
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
      {stopTarget && (
        <ConfirmDialog
          title="고정 수입 반복을 끌까요?"
          message="다음 달부터 자동으로 기록하지 않아요. 이미 기록된 수입은 남아요."
          confirmLabel="반복 끄기"
          onCancel={() => setStopTarget(null)}
          onConfirm={confirmStop}
        />
      )}
      {deleteTarget && (
        <ConfirmDialog
          title="수입 기록을 지울까요?"
          message={`${deleteTarget.title} ${formatWon(deleteTarget.amount)}`}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}
    </AppShell>
  );
};

export default Report;
