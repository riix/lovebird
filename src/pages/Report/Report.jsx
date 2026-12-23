import { Fragment, useMemo, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import MonthNav from '../../components/common/MonthNav.jsx';
import RollingNumber from '../../components/common/RollingNumber.jsx';
import BudgetSheet from '../../components/report/BudgetSheet.jsx';
import SortTabs from '../../components/common/SortTabs.jsx';
import FixedExpenseSheet from '../../components/expense/FixedExpenseSheet.jsx';
import SpentSheet from '../../components/report/SpentSheet.jsx';
import { formatWon, formatWonApprox, formatWonShort } from '../../utils/currency.js';
import { getCurrentMonth, getMonthOptions, localToday, weekdayOf } from '../../utils/month.js';
import { getBudgetFor, getBudgetReference, getCommentary, getMonthReport, getTrendCommentary } from '../../utils/report.js';

const monthNumber = (month) => Number(month.slice(5));

// 지출 예산(DESIGN.md 3.25): 한 달 지출 예산과 실제 지출을 한 장에 보여줘요.
// 12/21 사용자: 수입은 나중에 따로 관리하기로 하고 수입 기록·DB를 지웠어요. 탭 없이 요약(쓴 돈·고정 지출) → 해설 → 전망(따로, 전망 해설 포함) → 꼬리말.
// 나눠서가 기본(12/23 사용자 '나눠서를 기본값')
const VIEW_OPTIONS = [{ value: 'split', label: '나눠서' }, { value: 'sum', label: '합쳐서' }];
// 결과 금액 부호(12/23 사용자 '합산 금액은 기호 추가'): 남으면 +, 넘으면 −, 0은 부호 없음
const signOf = (amount) => (amount > 0 ? '+' : amount < 0 ? '−' : '');

// 계산 줄 왼쪽 기호(12/21 사용자 '계산 순서대로 정렬, 수학 기호'): 없으면 빈 칸으로 줄 맞춤
const Op = ({ children }) => <span className="calc-op">{children}</span>;

const Report = ({ expenses, plannedExpenses = [], budgets = [], household, me, partner, profilesById = {}, userId, onAddExpense, onSaveBudget, notify }) => {
  const today = localToday();
  const currentMonth = getCurrentMonth();
  const [month, setMonth] = useState(currentMonth);
  const months = useMemo(() => getMonthOptions(expenses.filter((row) => row.date.slice(0, 7) <= currentMonth)), [expenses, currentMonth]);
  const report = useMemo(() => getMonthReport({ month, today, expenses, plannedExpenses, budgets }), [month, today, expenses, plannedExpenses, budgets]);
  const commentary = useMemo(() => getCommentary(report), [report]);
  const trendCommentary = useMemo(() => getTrendCommentary(report), [report]);
  const monthName = `${monthNumber(month)}월`;
  const isCurrent = month === currentMonth;
  const [budgetOpen, setBudgetOpen] = useState(false);
  // 12/23 사용자 '둘 다 시트 별도로, 제목에 맞는 정보로': '지금까지 쓴 돈' → 그 달 실제 지출 시트, '남은 고정 지출' → 아직 안 나간 고정 지출만(합계 = 카드 숫자)
  // 시트 대상: 'all'(합쳐서) 또는 사람 id(나눠서 영역에서 누르면 그 사람 것만)
  const [spentFor, setSpentFor] = useState(null);
  const [fixedFor, setFixedFor] = useState(null);
  const openSpent = () => setSpentFor('all');
  const setFixedOpen = (open) => setFixedFor(open ? 'all' : null);
  const spentRows = useMemo(() => expenses.filter((expense) => expense.date.startsWith(month)), [expenses, month]);
  const fixedUpcoming = useMemo(() => plannedExpenses.filter((expense) => expense.date.startsWith(month)), [plannedExpenses, month]);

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
  // 12/21 사용자: 추이는 단순 참고용 → 큰 숫자와 빨강 카드는 정해진 지출(쓴 돈 + 남은 고정 지출) 기준이에요.
  // 이번 달: 예산에서 남은 돈 = 예산 − 정해진 지출. 지난달: 예산 − 쓴 돈.
  const left = budget ? (report.isPast ? gap : report.budgetLeft) : 0;
  const over = Boolean(budget) && left < 0;
  const conclusionLabel = report.isPast
    ? `지출 예산보다 ${over ? '더 쓴 돈' : '덜 쓴 돈'}`
    : over ? '지출 예산을 넘은 돈' : '예산에서 남은 돈';
  const budgetCompare = !budget ? ''
    : gap === 0 ? (report.isPast ? '꼭 맞게 썼어요' : '꼭 맞을 예정')
    : report.isPast ? `${formatWon(Math.abs(gap))} ${gap < 0 ? '더 썼어요' : '덜 썼어요'}`
    : `${money(gap)} ${gap < 0 ? '넘을 예정' : '여유'}`;

  // 큰 숫자: 숫자만 굴리고 '만 원'·'원'은 옆에 작게(한글은 오도미터 칸에 맞지 않아요)
  const bigNumber = budget ? (() => {
    const text = formatWon(Math.abs(left));
    const [, digits, unit] = text.match(/^([\d,.]+)\s*(.*)$/) || [null, text, ''];
    return <strong key={`${month}-${left}`}>{signOf(left) && <span className="report-sign">{signOf(left)}</span>}<RollingNumber text={digits} /><small>{unit}</small></strong>;
  })() : null;

  const budgetSetter = budget?.updatedBy ? (budget.updatedBy === userId ? me : profilesById[budget.updatedBy]) : null;
  const budgetSetterName = budgetSetter?.nickname || (budget?.updatedBy ? '탈퇴한 사람' : '');
  const budgetSetterClass = budget?.updatedBy === userId ? '' : budget?.updatedBy && profilesById[budget.updatedBy] ? ' is-partner' : ' is-gone';

  // 두 사람 칸으로 나눈 예산이면 예산 줄 아래에 사람별 금액(12/21 사용자 '합산으로 처리').
  const budgetMembers = [me && { id: userId, name: me.nickname, tone: 'me' }, partner && { id: partner.id, name: partner.nickname, tone: 'partner' }].filter(Boolean);
  const memberSplit = budget ? Object.entries(budget.memberAmounts || (budget.updatedBy ? { [budget.updatedBy]: budget.amount } : {})).map(([id, amount]) => {
    const known = budgetMembers.find((member) => member.id === id);
    return { id, amount, name: known?.name || profilesById[id]?.nickname || '탈퇴한 사람', tone: known?.tone || 'gone' };
  }).sort((a, b) => (a.tone === 'me' ? -1 : b.tone === 'me' ? 1 : 0)) : [];

  // 12/23 사용자 '개인별로도 함께도, 나눠서도 합쳐서도': 카드 위 '합쳐서 | 나눠서'. 나눠서는 같은 계산 순서로 줄마다 사람별 금액,
  // 맨 아래 각자 남은 돈. 예산=각자 적은 칸(예전 합계 예산은 정한 사람), 쓴 돈=기록한 사람, 고정 지출=등록한 사람 몫.
  const [view, setView] = useState('split');
  const canSplit = budgetMembers.length > 1;
  const split = canSplit && view === 'split';
  const people = budgetMembers.map((member) => {
    const budgetAmount = budget ? (memberSplit.find((item) => item.id === member.id)?.amount || 0) : 0;
    const spent = spentRows.filter((row) => row.userId === member.id).reduce((total, row) => total + row.amount, 0);
    const fixed = report.isPast ? 0 : fixedUpcoming.filter((row) => row.userId === member.id).reduce((total, row) => total + row.amount, 0);
    return { ...member, budget: budgetAmount, spent, fixed, left: budgetAmount ? budgetAmount - spent - fixed : null };
  });
  const sheetOwner = (id) => (id === 'all' ? '' : `${people.find((person) => person.id === id)?.name || ''} · `);

  return (
    <AppShell household={household} me={me} partner={partner} onAddExpense={onAddExpense}>
      <div className="dashboard inner-page report-page">
        <header className="page-header report-header">
          <h1>월별 지출 예산</h1>
          <div className="page-header-end"><MonthNav months={months} value={month} onChange={setMonth} /></div>
        </header>
        <p className="report-basis">{yearMonth} · {basis}</p>

        {/* 요약 카드(12/21 사용자: 쓴 돈·고정 지출은 한 묶음, 지금 속도로 본 추이는 따로) */}
        <section className={`report-overview${over && !split ? ' is-short' : ''}${split ? ' is-split' : ''}`} aria-labelledby="report-summary-title">
          <div className="report-overview-head">
            <h2 className="report-overview-title" id="report-summary-title">{monthName} 지출 예산</h2>
            {canSplit && <SortTabs options={VIEW_OPTIONS} value={view} onChange={setView} label="지출 예산 보기" />}
          </div>
          {split ? (
            /* 나눠서(12/23 사용자 '각자 영역으로 나누어 취급'): 사람마다 따로 영역. 내 예산 − 내가 쓴 돈 − 내 남은 고정 지출 = 내 남은 돈.
               합계는 '합쳐서'에서만. 넘은 사람 영역만 붉게. 바꾸기는 내 영역에만(각자 자기 칸만 고침). */
            <div className="report-areas">
              {people.map((person) => (
                <div key={person.id} className={`report-area is-${person.tone}${person.left !== null && person.left < 0 ? ' is-over' : ''}`}>
                  <h3 className={`report-area-name expense-person${person.tone === 'me' ? '' : ` is-${person.tone}`}`}><i aria-hidden="true" />{person.name}</h3>
                  <div className="report-budget-line">
                    <span><Op />한 달 지출 예산</span>
                    <b>{person.budget ? formatWon(person.budget) : '없음'}</b>
                    {isCurrent && person.tone === 'me' && <button type="button" className="report-overview-edit" onClick={() => setBudgetOpen(true)}>{person.budget ? '바꾸기' : '정하기'}</button>}
                  </div>
                  <table className="report-table is-calc">
                    <tbody>
                      <tr className="is-link" onClick={() => setSpentFor(person.id)}><th scope="row"><Op>{person.budget ? '−' : ''}</Op><button type="button" className="calc-link" onClick={(event) => { event.stopPropagation(); setSpentFor(person.id); }}>{report.isPast ? '쓴 돈' : '지금까지 쓴 돈'}<Icon name="chevronRight" size={14} strokeWidth={2.4} /></button></th><td>{formatWon(person.spent)}</td></tr>
                      {!report.isPast && <tr className="is-link" onClick={() => setFixedFor(person.id)}><th scope="row"><Op>{person.budget ? '−' : '+'}</Op><button type="button" className="calc-link" onClick={(event) => { event.stopPropagation(); setFixedFor(person.id); }}>남은 고정 지출<Icon name="chevronRight" size={14} strokeWidth={2.4} /></button></th><td>{formatWon(person.fixed)}</td></tr>}
                    </tbody>
                  </table>
                  <div className="report-conclusion is-result">
                    <span><Op>=</Op>{person.left === null ? (report.isPast ? '쓴 돈' : '정해진 지출') : person.left < 0 ? '예산을 넘은 돈' : '예산에서 남은 돈'}</span>
                    <strong>{person.left !== null && signOf(person.left)}{formatWon(person.left === null ? person.spent + person.fixed : Math.abs(person.left))}</strong>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {budget && (
                <div className="report-budget-line">
                  <span><Op />한 달 지출 예산</span>
                  <b>{formatWon(budget.amount)}</b>
                  {isCurrent && <button type="button" className="report-overview-edit" onClick={() => setBudgetOpen(true)}>바꾸기</button>}
                </div>
              )}
              {budget && memberSplit.length > 0 && (partner || memberSplit.length > 1) && (
                <p className="report-budget-split">
                  {memberSplit.map((member, index) => (
                    <Fragment key={member.id}>
                      {index > 0 && ' · '}
                      <span className={`expense-person${member.tone === 'me' ? '' : ` is-${member.tone}`}`}><i aria-hidden="true" />{member.name} {formatWonApprox(member.amount)}</span>
                    </Fragment>
                  ))}
                </p>
              )}
              {!budget && (
                <div className="report-conclusion is-empty">
                  <span>{isCurrent ? '지출 예산을 정하면 쓸 돈과 비교해 드려요' : `${monthName}엔 정한 지출 예산이 없어요`}</span>
                  {isCurrent && <button type="button" className="button-primary report-cta" onClick={() => setBudgetOpen(true)}><Icon name="plus" size={18} />지출 예산 정하기</button>}
                </div>
              )}

              {/* 계산 순서(12/21 사용자): 지출 예산 − 쓴 돈 − 남은 고정 지출 = 예산에서 남은 돈(큰 숫자는 맨 아래 결과 자리).
                  예산이 없으면 쓴 돈 + 남은 고정 지출 = 정해진 지출. 지난달은 남은 고정 지출 없이 쓴 돈만 빼요. */}
              <table className="report-table is-calc">
                <tbody>
                  <tr className="is-link" onClick={openSpent}><th scope="row"><Op>{budget ? '−' : ''}</Op><button type="button" className="calc-link" onClick={(event) => { event.stopPropagation(); openSpent(); }}>{report.isPast ? '쓴 돈' : '지금까지 쓴 돈'}<Icon name="chevronRight" size={14} strokeWidth={2.4} /></button></th><td>{formatWon(report.spent)}</td></tr>
                  {!report.isPast && <tr className="is-link" onClick={() => setFixedOpen(true)}><th scope="row"><Op>{budget ? '−' : '+'}</Op><button type="button" className="calc-link" onClick={(event) => { event.stopPropagation(); setFixedOpen(true); }}>남은 고정 지출<Icon name="chevronRight" size={14} strokeWidth={2.4} /></button></th><td>{formatWon(report.plannedFixed)}</td></tr>}
                  {!budget && !report.isPast && <tr className="report-total"><th scope="row"><Op>=</Op>정해진 지출</th><td>{formatWon(report.committed)}</td></tr>}
                </tbody>
              </table>
              {budget && (
                <div className="report-conclusion is-result">
                  <span><Op>=</Op>{conclusionLabel}</span>
                  {bigNumber}
                </div>
              )}
              {budget && (
                <p className="report-overview-note">
                  {monthNumber(budget.month)}월부터 같은 금액
                  {budgetSetterName && <> · <span className={`expense-person${budgetSetterClass}`}><i aria-hidden="true" />{budgetSetterName}</span>님이 정했어요</>}
                </p>
              )}
            </>
          )}
        </section>

        {/* 해설: 요약 카드 숫자(쓴 돈·고정 지출·예산)의 이유를 풀어 말해요. 전망 해설은 전망 카드 안에 따로 */}
        <section className="report-section" aria-labelledby="report-commentary-title">
          <h2 className="report-section-title" id="report-commentary-title">해설</h2>
          <p className="report-commentary">
            {commentary.map((part, index) => (part.strong ? <b key={index}>{part.text}</b> : <span key={index}>{part.text}</span>))}
          </p>
        </section>

        {/* 전망(단순 참고용, 12/21 사용자 이름 '전망'): '영역을 분리' → 요약 카드 밖 흰 카드로 따로. 지난달은 없고, 달 초엔 한 줄 안내만 */}
        {!report.isPast && (
          <section className="report-section report-trend" aria-labelledby="report-trend-title">
            <h2 className="report-section-title" id="report-trend-title">전망</h2>
            {/* 남은 날 하루 금액(12/21 사용자 '남은 며칠은 전망 영역으로')은 달 초에도 보여요 */}
            {(!report.early || (budget && report.daysLeft > 0)) && (
              <table className="report-table">
                <tbody>
                  {budget && report.daysLeft > 0 && (
                    <tr>
                      <th scope="row">남은 {report.daysLeft}일 하루에<small>예산에서 남은 돈 ÷ 남은 날</small></th>
                      <td>{report.budgetDaily ? `${formatWonShort(report.budgetDaily)}까지` : '남은 예산 없음'}</td>
                    </tr>
                  )}
                  {!report.early && (
                    <>
                      <tr><th scope="row">그 밖의 지출 더 쓸 예상<small>하루 평균 × 남은 {report.daysLeft}일</small></th><td>+{money(report.trendExtra)}</td></tr>
                      <tr><th scope="row">말일까지 쓸 돈 예상</th><td>{money(report.spend)}</td></tr>
                      {budget && <tr><th scope="row">지출 예산과 비교</th><td>{budgetCompare}</td></tr>}
                    </>
                  )}
                </tbody>
              </table>
            )}
            {report.early && <p className="report-trend-empty">아직 달 초라 쓰는 속도로 전망하기 어려워요. 5일이 지나고 기록이 3건 넘게 쌓이면 보여 드려요.</p>}
            {trendCommentary.length > 0 && (
              <p className="report-commentary report-trend-commentary">
                {trendCommentary.map((part, index) => (part.strong ? <b key={index}>{part.text}</b> : <span key={index}>{part.text}</span>))}
              </p>
            )}
          </section>
        )}

        <footer className="dashboard-footer report-footer">
          <span>쓸 돈 예상은 고정 지출은 그대로, 그 밖의 지출은 지금까지의 하루 평균으로 말일까지 늘려 계산해요.</span>
          <span>5일이 지나기 전이나 기록이 3건보다 적으면 지금까지 쓴 돈과 남은 고정 지출만 더해요.</span>
          <span>지출 예산은 정한 달부터 다음 달로 이어지고, 지난달 지출 예산은 바뀌지 않아요. 두 사람이 각자 자기 몫만 적고 바꿔요.</span>
        </footer>
      </div>

      {spentFor && <SpentSheet title={`${sheetOwner(spentFor)}${monthName} ${report.isPast ? '쓴 돈' : '지금까지 쓴 돈'}`} rows={spentFor === 'all' ? spentRows : spentRows.filter((row) => row.userId === spentFor)} onClose={() => setSpentFor(null)} />}
      {fixedFor && <FixedExpenseSheet month={month} title={`${sheetOwner(fixedFor)}${monthName} 남은 고정 지출`} done={[]} upcoming={fixedFor === 'all' ? fixedUpcoming : fixedUpcoming.filter((row) => row.userId === fixedFor)} onClose={() => setFixedFor(null)} />}
      {budgetOpen && (
        <BudgetSheet
          month={currentMonth}
          budget={getBudgetFor(budgets, currentMonth)}
          reference={getBudgetReference({ month: currentMonth, expenses })}
          members={budgetMembers}
          onClose={() => setBudgetOpen(false)}
          onSave={async (amount) => {
            await onSaveBudget(currentMonth, amount);
            notify(amount ? '내 지출 예산을 정했어요.' : '내 지출 예산을 비웠어요.');
          }}
        />
      )}
    </AppShell>
  );
};

export default Report;
