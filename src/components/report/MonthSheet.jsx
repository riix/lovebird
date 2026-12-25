import { Fragment, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomSheet from '../common/BottomSheet.jsx';
import Icon from '../layout/Icon.jsx';
import CategoryBreakdown, { CATEGORY_VIEW } from '../expense/CategoryBreakdown.jsx';
import CategorySheet from '../expense/CategorySheet.jsx';
import ExpenseDayList from '../expense/ExpenseDayList.jsx';
import FixedExpenseSheet from '../expense/FixedExpenseSheet.jsx';
import BudgetCalc from './BudgetCalc.jsx';
import Commentary from './Commentary.jsx';
import PersonDots from '../common/PersonDots.jsx';
import SpendCard from './SpendCard.jsx';
import useMediaQuery, { SPLIT_UP } from '../../hooks/useMediaQuery.js';
import useSlidingPill from '../../hooks/useSlidingPill.js';
import { formatWon } from '../../utils/currency.js';
import { byNewest, getDayTotals, groupExpensesByDate } from '../../utils/expenseStats.js';
import { getCommentary, getPersonReport } from '../../utils/report.js';
import { onRovingKeyDown, rovingTabIndex } from '../../utils/rovingFocus.js';

const LIST_LIMIT = 5;

// 탭 하나의 내용. 세 탭 모두 같은 순서: 예산 줄 → 쓴 돈 카드(대시보드 각자 칸과 같은 모양 + 남은 계산) → 해설 문장 → 지출 목록(최근 5건 + 더 보기) → 카테고리별 → '지출 내역에서 보기'.
// personExpenses: 이 탭에서 셀 지출(모든 달, 카테고리별의 지난달 비교에도 써요). person이 없으면 함께(탈퇴한 사람이 남긴 기록까지, 대시보드 총액과 같은 숫자)예요.
// PC(1200px 이상, split)는 좌우 두 칸: 왼쪽 탭(tabs)·예산·쓴 돈·해설·카테고리별, 오른쪽 지출 목록.
// 예산과 해설은 카드 밖 흰 바탕에 둬요(12/23 사용자). 위에서부터 예산 − 쓴 돈 − 남은 고정 지출 = 남은 돈으로 읽혀요.
const MonthView = ({ split, tabs, report, person, card, personExpenses, plannedExpenses, categoryView, onCategoryViewChange, onOpenCategory, onEditBudget, onOpenFixed, onOpenExpenses }) => {
  const { month } = report;
  const current = person ? person.tone : 'all';
  const rows = useMemo(() => personExpenses.filter((expense) => expense.date.startsWith(month)).sort(byNewest), [personExpenses, month]);
  const upcoming = useMemo(() => plannedExpenses.filter((expense) => expense.date.startsWith(month) && (!person || expense.userId === person.id)), [plannedExpenses, person?.id, month]); // eslint-disable-line react-hooks/exhaustive-deps
  // 목록이 길어도 카테고리별이 금방 보이게 최근 5건만 먼저(날짜 머리말 합계는 그날 전체)
  const [showAll, setShowAll] = useState(false);
  // 탭을 바꾸면 맨 위부터, '더 보기'는 접힌 채로
  const bodyRef = useRef(null);
  useLayoutEffect(() => { setShowAll(false); bodyRef.current.scrollTop = 0; }, [current]);
  const shownRows = showAll ? rows : rows.slice(0, LIST_LIMIT);
  const { dayTotals } = useMemo(() => getDayTotals(rows), [rows]);
  const viewReport = useMemo(() => (person ? getPersonReport(report, person) : report), [report, person]);
  const commentary = useMemo(() => getCommentary(viewReport), [viewReport]);
  const { budget, isPast } = viewReport;
  const editLabel = budget ? '수정' : '정하기';

  const expenseList = (
    <section className="fixed-sheet-group category-sheet-list month-view-list">
      <h3><span>지출 목록 <small>{rows.length}건</small></span></h3>
      {rows.length
        ? <ExpenseDayList days={Object.entries(groupExpensesByDate(shownRows))} dayTotals={dayTotals} />
        : <p className="dashboard-empty">{Number(month.slice(5))}월에는 적은 지출이 없어요.</p>}
      {rows.length > shownRows.length && (
        <button type="button" className="text-link month-view-more" onClick={() => setShowAll(true)}>{rows.length - shownRows.length}건 더 보기<Icon name="chevronDown" size={16} strokeWidth={2.2} /></button>
      )}
    </section>
  );
  const categoryList = rows.length > 0 && (
    <CategoryBreakdown
      className="fixed-sheet-group month-view-categories"
      heading={<h3><span>카테고리별</span></h3>}
      expenses={personExpenses}
      month={month}
      view={categoryView}
      onViewChange={onCategoryViewChange}
      onOpenCategory={onOpenCategory}
    />
  );

  // key: 탭을 바꾸면 내용을 새로 그려요(금액 굴리기도 처음부터). 기간 탭은 그대로 있어야 방향키로 옮길 때 포커스가 남아요.
  return (
    <div className="month-sheet-body month-view-body" ref={bodyRef}>
      <div className="sheet-col is-pinned">
        {split && tabs}
        <Fragment key={current}>
          <div className="month-view-budget">
            <span>{!budget && onEditBudget ? '예산을 정해 주세요' : '한 달 지출 예산'}</span>
            <div className="month-view-budget-value">
              {budget ? <b>{formatWon(budget.amount)}</b> : !onEditBudget && <em>{isPast ? '없음' : '아직 안 정했어요'}</em>}
              {onEditBudget && <button type="button" className="text-link pill-link" onClick={onEditBudget} aria-haspopup="dialog" aria-label={`내 지출 예산 ${editLabel}`}>{editLabel}</button>}
            </div>
          </div>
          <div className="total-person month-view-card">
            <SpendCard {...card} rollKey={month} />
            <BudgetCalc report={viewReport} restOnly onOpenFixed={upcoming.length ? () => onOpenFixed(upcoming) : undefined} />
          </div>
          <Commentary parts={commentary} />
          {split && categoryList}
        </Fragment>
      </div>
      <div className="sheet-col" key={current}>
        {expenseList}
        {!split && categoryList}
        <button type="button" className="text-link category-sheet-more" onClick={onOpenExpenses}>
          지출 내역에서 보기<Icon name="chevronRight" size={14} strokeWidth={2.2} />
        </button>
      </div>
    </div>
  );
};

// 한 달 시트(DESIGN.md 3.26, 12/23 사용자 '공통 UI로 합쳐서 | 리촤드 | 짝꿍 탭'): 대시보드의 예산 줄은 '함께', 각자 칸은 그 사람 탭으로 열려요.
// 지출은 보기만 하고, 예산은 이번 달 내 탭에서만 바꿔요(각자 자기 예산만). 혼자 쓰면 탭 없이 하나만 보이고 거기서 바꿔요.
// people: getBudgetPeople(나 먼저). cards: 대시보드 각자 칸의 값 { me, partner }. initialTab: 'all' | 'me' | 'partner'
const MonthSheet = ({ report, people, cards, initialTab = 'all', expenses, plannedExpenses = [], onEditBudget, onClose }) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState(initialTab);
  const [fixedRows, setFixedRows] = useState(null);
  const [openCategory, setOpenCategory] = useState(null); // 위에 겹쳐 여는 카테고리 상세 시트의 카테고리 id
  const [categoryView, setCategoryView] = useState(CATEGORY_VIEW); // 비교·정렬은 탭을 바꿔도 그대로, 펼침만 접어요
  const changeTab = (tone) => { setTab(tone); setCategoryView((view) => ({ ...view, open: false })); };
  const monthName = `${Number(report.month.slice(5))}월`;
  const hasTabs = people.length > 1;
  const person = hasTabs ? people.find((item) => item.tone === tab) : undefined;
  const current = person ? person.tone : 'all';
  const personExpenses = useMemo(() => (person ? expenses.filter((expense) => expense.userId === person.id) : expenses), [expenses, person?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const canEdit = !report.isPast && (person ? person.tone === 'me' : !hasTabs);
  // 함께 카드: 쓴 돈은 대시보드 총액, 비율은 두 사람 예산을 더한 금액 기준. 한 사람만 정했으면 비율이 맞지 않아 빈 막대로 두고 알려요.
  // 남은 돈은 바로 아래 계산표에 있어 카드에서는 빼요(12/23 사용자).
  const members = [cards.me, cards.partner].filter(Boolean);
  const partial = hasTabs && people.filter((item) => item.budget).length === 1;
  const card = person ? { ...cards[person.tone], amountLabel: report.isPast ? '쓴 돈' : '지금까지 쓴 돈', left: null, note: null } : {
    name: '함께 쓴 돈',
    tone: hasTabs ? 'both' : undefined,
    amount: report.spent,
    budget: partial ? 0 : report.budget?.amount || 0,
    note: partial ? '한 사람만 예산을 정했어요' : null,
  };
  const split = useMediaQuery(SPLIT_UP);
  const { containerRef, pillRef } = useSlidingPill({ target: '.is-active', deps: [current, hasTabs, split] });

  const tabs = hasTabs && (
    <div className="period-tabs month-view-tabs" role="tablist" aria-label="누구의 한 달" ref={containerRef} onKeyDown={onRovingKeyDown}>
      <span className="tab-pill" ref={pillRef} aria-hidden="true" />
      {[{ tone: 'all', name: '함께' }, ...people].map((item) => (
        <button key={item.tone} type="button" role="tab" aria-selected={current === item.tone} tabIndex={rovingTabIndex(current === item.tone)} className={current === item.tone ? 'is-active' : ''} onClick={() => changeTab(item.tone)}>
          <PersonDots tone={item.tone === 'all' ? 'both' : item.tone} /><span className="month-view-tab-name">{item.name}</span>
        </button>
      ))}
    </div>
  );

  return (
    <>
      <BottomSheet className="is-wide" labelledBy="month-view-title" onClose={onClose}>
        {(close) => (
          <>
            <div className="sheet-heading">
              <h2 id="month-view-title" className="month-view-title">{monthName} 한 달{hasTabs && ` · ${person ? person.name : '함께'}`}</h2>
              <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
            </div>
            {!split && tabs}
            <MonthView
              split={split}
              tabs={tabs}
              report={report}
              person={person}
              card={card}
              personExpenses={personExpenses}
              plannedExpenses={plannedExpenses}
              categoryView={categoryView}
              onCategoryViewChange={setCategoryView}
              onOpenCategory={setOpenCategory}
              onEditBudget={canEdit ? onEditBudget : undefined}
              onOpenFixed={setFixedRows}
              onOpenExpenses={() => close(() => navigate(`/expenses?${person ? `person=${person.tone}&` : ''}month=${report.month}`))}
            />
          </>
        )}
      </BottomSheet>
      {openCategory && <CategorySheet categoryId={openCategory} month={report.month} expenses={personExpenses} person={person} onClose={() => setOpenCategory(null)} />}
      {fixedRows && <FixedExpenseSheet month={report.month} title={`${person ? `${person.name} · ` : ''}${monthName} 남은 고정 지출`} done={[]} upcoming={fixedRows} onClose={() => setFixedRows(null)} />}
    </>
  );
};

export default MonthSheet;
