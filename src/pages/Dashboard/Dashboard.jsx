import { useEffect, useMemo, useState } from 'react';
import useMediaQuery, { SPLIT_UP } from '../../hooks/useMediaQuery.js';
import { Link } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import { formatCurrency, formatWon, formatWonShort, formatWonApprox } from '../../utils/currency.js';
import { byNewest, getDayTotals, groupExpensesByDate, getExpenseStats, getCategoryComparison, getDaysSinceLastRecord, getMonthInsights, getPersonDayTotal } from '../../utils/expenseStats.js';
import { getCurrentMonth, formatShortMonth, getMonthOptions, getDataDateRange, getExpenseDateRange, getNextMonth, isFutureMonth, localToday } from '../../utils/month.js';
import { getBudgetFor, getBudgetLeft, getBudgetPeople, getBudgetReference, getCommentary, getMonthReport, getSharedReport, signOf } from '../../utils/report.js';
import BudgetSheet from '../../components/report/BudgetSheet.jsx';
import Odometer from '../../components/common/Odometer.jsx';
import PersonDots from '../../components/common/PersonDots.jsx';
import SpendCard, { LONG_AMOUNT, RecordAge } from '../../components/report/SpendCard.jsx';
import MonthSheet from '../../components/report/MonthSheet.jsx';
import BudgetOutlook from '../../components/report/BudgetOutlook.jsx';
import BudgetCalc from '../../components/report/BudgetCalc.jsx';
import NewsTicker, { readTickerLines, saveTickerLines } from '../../components/report/NewsTicker.jsx';
import { formatDaysUntil, getMissingReason, getNewsLines, readNewsOff, saveNewsOff } from '../../components/report/newsLines.jsx';
import { readNewsOrder, shuffleNewsOrder, sortNews } from '../../components/report/newsOrder.js';
import NewsSheet from '../../components/report/NewsSheet.jsx';
import Commentary from '../../components/report/Commentary.jsx';
import FixedExpenseSheet from '../../components/expense/FixedExpenseSheet.jsx';
import CategorySheet from '../../components/expense/CategorySheet.jsx';
import CategoryBreakdown, { CATEGORY_VIEW } from '../../components/expense/CategoryBreakdown.jsx';
import QuickEntry from '../../components/expense/QuickEntry.jsx';
import MonthNav from '../../components/common/MonthNav.jsx';
import ExpenseDayList from '../../components/expense/ExpenseDayList.jsx';
import useRevealOnScroll from '../../hooks/useRevealOnScroll.js';
import MonthCalendar from '../../components/common/MonthCalendar.jsx';
import CardSorter, { SortCard } from '../../components/common/CardSorter.jsx';
import { readCardLayout, saveCardLayout } from '../../utils/screenOrder.js';
import AnniversaryStrip from '../../components/anniversary/AnniversaryStrip.jsx';
import AnniversaryNames from '../../components/anniversary/AnniversaryNames.jsx';
import AnniversarySheet from '../../components/anniversary/AnniversarySheet.jsx';
import { addDays, getMonthOccurrences, getOccurrences, groupByDate } from '../../utils/anniversary.js';

// 총액 아래 다음 고정 지출 한 줄: '3일 뒤 관리비 414,370원이 나가요 · 남은 2건 ›'. 누르면 이번 달 고정 지출 시트.
const NextFixed = ({ next, count, onOpen }) => (
  <button type="button" className="total-remaining" onClick={onOpen} aria-haspopup="dialog">
    <span><em>{formatDaysUntil(localToday(), next.date)}</em> {next.merchant} {formatCurrency(next.amount)}원이 나가요{count > 1 && <> · 남은 {count}건</>}</span>
    <Icon name="chevronRight" size={14} strokeWidth={2.2} />
  </button>
);

// 총액 카드의 예산 줄(DESIGN.md 3.25): 막대(쓴 돈 진하게, 이번 달 남은 고정 지출 옅게) + '예산에서 남은 돈 2,788,330원 ›'. 누르면 한 달 시트 '함께'.
// 예산은 각자 칸을 눌러 여는 한 달 시트의 내 탭에서 바꿔요(12/23 사용자).
// 막대와 남은 돈은 모두 예산을 정했을 때만 보여요(12/25 사용자, getSharedReport). 아니면 이번 달에 내가 안 정했을 때만 '이번 달 예산 정하기'(onSet, 바로 적는 시트)를 보여요.
const BudgetLine = ({ report, onOpen, onSet }) => {
  const { budget } = report;
  if (!budget) {
    return onSet ? (
      <button type="button" className="total-budget is-empty" onClick={onSet} aria-haspopup="dialog">
        <span className="total-budget-text"><span>이번 달 예산 정하기</span><Icon name="chevronRight" size={16} strokeWidth={2.2} /></span>
      </button>
    ) : null;
  }
  const left = getBudgetLeft(report);
  const over = left < 0;
  const share = (amount) => `${Math.min(100, (amount / budget.amount) * 100)}%`;
  return (
    <button type="button" className={`total-budget${over ? ' is-over' : ''}`} onClick={onOpen} aria-haspopup="dialog">
      <span className="total-budget-bar" aria-hidden="true">
        <i className="is-committed" style={{ width: share(report.committed) }} />
        <i style={{ width: share(report.spent) }} />
      </span>
      <span className="total-budget-text">
        <span>{over ? '예산을 넘은 돈' : '예산에서 남은 돈'}</span>
        <b>{signOf(left)}{formatWon(Math.abs(left))}</b>
        <Icon name="chevronRight" size={16} strokeWidth={2.2} />
      </span>
    </button>
  );
};
// 각자 칸 아래 '지출 풀이 보기 ⌄'(12/23 사용자 '토글로'): 펼치면 제목 '지출 풀이' → 두 사람을 합친 계산 → 해설 문장(12/25 사용자 '해설 제목을 표 위에') → '지출 미리보기' 표와 문장(이름은 12/25 사용자가 '해설'·'전망'에서 바꿈. 12/23 사용자 '전망도 포함'·'전망표도 대시보드에'. 지난달은 전망 없이 해설만). 접힘이 기본이고, 펼쳐 둔 경우만 기기에 저장해요.
const COMMENTARY_KEY = 'inko.commentaryOpen';
const readCommentaryOpen = () => { try { return window.localStorage.getItem(COMMENTARY_KEY) === '1'; } catch { return false; } };
// onOpenFixed: 계산표의 '남은 고정 지출 ›'을 누르면 여는 시트(남은 게 없으면 넘기지 않아요).
// onEditBudget: 이번 달만. 나만 정한 달은 합친 예산 줄이 없어 넘기지 않아요(내 탭에서 고쳐요).
const CommentaryToggle = ({ report, onOpenFixed, onEditBudget }) => {
  const [open, setOpen] = useState(readCommentaryOpen);
  const parts = useMemo(() => getCommentary(report), [report]);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try { if (next) window.localStorage.setItem(COMMENTARY_KEY, '1'); else window.localStorage.removeItem(COMMENTARY_KEY); } catch { /* 무시 */ }
  };
  return (
    <div className={`total-commentary${open ? ' is-open' : ''}`}>
      <button type="button" className="text-link" onClick={toggle} aria-expanded={open} aria-controls="total-commentary-text">{open ? '지출 풀이 접기' : '지출 풀이 보기'}<Icon name="chevronDown" size={16} strokeWidth={2.2} /></button>
      <div className="total-commentary-body" id="total-commentary-text"><div>
        <h3>지출 풀이</h3>
        {(report.budget || !report.isPast) && <div className="report-box"><BudgetCalc report={report} onOpenFixed={onOpenFixed} onEditBudget={onEditBudget} /></div>}
        <Commentary parts={parts} />
        <BudgetOutlook report={report} />
      </div></div>
    </div>
  );
};

const UPCOMING_DAYS = 30; // 이번 달 화면의 기념일 줄: 오늘부터 30일 안
const RECENT_COUNT = 5; // 최근 지출에 보여줄 건수. 마지막 날짜는 그날 끝까지 보여줘서 더 많을 수 있어요
const RECENT_PLANNED = 2; // 최근 지출 위에 함께 보여줄 곧 나갈 고정 지출 수
const SHEET_DAYS = 365; // 이번 달 화면의 기념일 시트: 앞으로 1년

const Dashboard = ({ expenses, plannedExpenses: allPlanned = [], anniversaries = [], showHolidays = true, budgets = [], userId, onSaveBudget, notify, household, me, partner, onAddExpense, onQuickSave, onQuickDetail, onEditExpense, onDeleteExpense, onStopRecurring, highlightId }) => {
  const [month, setMonth] = useState(getCurrentMonth);
  const [selectedDate, setSelectedDate] = useState(null);
  const [fixedOpen, setFixedOpen] = useState(false);
  const [leftFixedOpen, setLeftFixedOpen] = useState(false); // '지출 풀이 보기'의 남은 고정 지출 시트(나갈 예정만)
  const [budgetEditOpen, setBudgetEditOpen] = useState(false); // 한 달 지출 예산 적는 시트
  const [monthTab, setMonthTab] = useState(null); // 한 달 시트를 여는 탭: 'all' | 'me' | 'partner'
  const [openCategory, setOpenCategory] = useState(null); // 카테고리 상세 시트 { id, month }
  const [categoryView, setCategoryView] = useState(CATEGORY_VIEW); // 어디에 썼을까요: 비교·정렬·펼침(카드를 옮기거나 다음 달을 보고 와도 그대로)
  const [anniversaryOpen, setAnniversaryOpen] = useState(false);
  const [newsOpen, setNewsOpen] = useState(false); // 뉴스티커 문구를 고르는 시트
  const [newsOrder, setNewsOrder] = useState(readNewsOrder); // 뉴스티커에 나오는 순서(시트에서 바꾸면 다시 섞기)
  const [tickerLines, setTickerLines] = useState(readTickerLines); // 뉴스티커에 한 번에 보이는 줄 수(1 | 3)
  const changeTickerLines = (count) => {
    if (count === tickerLines) return;
    setTickerLines(count);
    saveTickerLines(count);
    setNewsOrder(shuffleNewsOrder());
  };
  const [newsOff, setNewsOff] = useState(readNewsOff); // 뉴스티커에서 끈 문구
  const changeNewsOff = (keys) => { setNewsOff(keys); saveNewsOff(keys); setNewsOrder(shuffleNewsOrder()); };
  const changeMonth = (value) => { setMonth(value); setSelectedDate(null); };
  // 오늘 날짜를 기준으로 비교·요약하니 날이 바뀌면 다시 구해요.
  const today = localToday();
  const stats = useMemo(() => getExpenseStats(expenses, month), [expenses, month]);
  const comparison = useMemo(() => getCategoryComparison(expenses, month), [expenses, month, today]); // eslint-disable-line react-hooks/exhaustive-deps
  // 지출 예산(DESIGN.md 3.25): 고른 달의 예산에서 남은 돈. 다음 달 미리 보기에는 안 보여요.
  const monthReport = useMemo(() => getMonthReport({ month, today, expenses, plannedExpenses: allPlanned, budgets }), [month, today, expenses, allPlanned, budgets]);
  const budgetMembers = useMemo(() => [
    me && { id: userId, name: me.nickname, tone: 'me' },
    partner && { id: partner.id, name: partner.nickname, tone: 'partner' },
  ].filter(Boolean), [me, partner, userId]);
  const budgetPeople = useMemo(() => getBudgetPeople({ report: monthReport, members: budgetMembers, expenses, plannedExpenses: allPlanned }), [monthReport, budgetMembers, expenses, allPlanned]);
  // 합친 예산 비교는 모두 정했을 때만(12/25 사용자). 각자 칸은 budgetPeople의 자기 예산을 그대로 써요.
  const report = useMemo(() => getSharedReport(monthReport, budgetPeople), [monthReport, budgetPeople]);
  const canSetBudget = !report.isPast && !budgetPeople.find((person) => person.tone === 'me')?.budget;
  const insights = useMemo(() => getMonthInsights(expenses, month), [expenses, month, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const recordAge = useMemo(() => ({
    me: getDaysSinceLastRecord(expenses, 'me'),
    partner: getDaysSinceLastRecord(expenses, 'partner'),
  }), [expenses, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const spentByAmount = categories.filter((category) => stats.categories[category.id]).sort((a, b) => stats.categories[b.id] - stats.categories[a.id]);
  const topCategory = spentByAmount[0] ? getCategory(spentByAmount[0].id) : null;
  const meAmount = stats.people.me || 0;
  const partnerAmount = stats.people.partner || 0;
  // 각자 칸과 한 달 시트 맨 위 카드에 같은 값으로 써요. 혼자 쓰면 총액 카드의 예산 줄과 같은 내용이라 남은 돈·예산 안내 줄은 넣지 않아요.
  const cardOf = (tone, name, amount) => {
    const { budget = 0, left = null } = budgetPeople.find((person) => person.tone === tone) || {};
    return {
      name, tone, amount, budget,
      left: partner ? left : null,
      note: !partner || budget ? null : tone === 'me' && !report.isPast ? '예산을 정해 주세요' : '예산 없음',
    };
  };
  const ageOf = (tone) => <RecordAge days={recordAge[tone]} todayAmount={getPersonDayTotal(expenses, tone, today)} />;
  const spendCards = {
    me: cardOf('me', me?.nickname || '나', meAmount),
    partner: partner ? cardOf('partner', partner.nickname, partnerAmount) : null,
  };
  // 나갈 예정: 다음 달 미리 보기용(plannedExpenses)과 이번 달 남은 반복일(remaining). 달력은 둘 다 흐리게 보여줘요.
  const plannedExpenses = allPlanned.filter((expense) => isFutureMonth(expense.date.slice(0, 7)));
  const remaining = allPlanned.filter((expense) => expense.date.startsWith(getCurrentMonth()));
  // 이번 달 자동 기록된 고정 지출(반복일 순): 고정 지출 시트의 '나갔어요'
  const fixedDone = expenses
    .filter((expense) => expense.recurringId && expense.date.startsWith(getCurrentMonth()))
    .sort((a, b) => a.date.localeCompare(b.date) || b.amount - a.amount);
  const sorted = useMemo(() => [...stats.expenses].sort(byNewest), [stats]);
  // 날짜별 합계와 기록한 사람(달력 날짜 아래, 지출 목록 날짜 머리말). 달력은 달을 넘어 이어지므로 전체 기록으로 모아요.
  const { dayTotals, dayPeople, dayHighlights } = useMemo(() => getDayTotals(expenses), [expenses]);
  const dayRows = (date, planned) => (planned ? allPlanned : expenses).filter((expense) => expense.date === date);
  // 날짜를 고르면 그날 지출 전부, 아니면 최근 5건. 5건째 날짜는 자르지 않고 그날 끝까지 보여줘서 머리말 합계와 맞아요(1/2 사용자).
  const lastListedDate = sorted[RECENT_COUNT - 1]?.date || '';
  const listed = sorted.filter((expense) => (selectedDate ? expense.date === selectedDate : expense.date >= lastListedDate));
  // 이번 달 최근 지출에는 곧 나갈 고정 지출을 가까운 것부터 2건 더해요. 지출 내역처럼 날짜순(최신이 위)이고, 최근 지출 건수와 합계에는 넣지 않아요.
  const soonPlanned = month === getCurrentMonth() && !selectedDate ? remaining.slice(0, RECENT_PLANNED) : [];
  const listedRows = [...soonPlanned, ...listed].sort(byNewest);
  const listedDays = groupExpensesByDate(listedRows);
  const selectedLabel = selectedDate ? `${Number(selectedDate.slice(5, 7))}월 ${Number(selectedDate.slice(8))}일` : '';
  const formatWeekday = (date) => new Intl.DateTimeFormat('ko-KR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  // 다음 달에 고정 지출이나 가족 기념일이 있으면 다음 달까지 미리 볼 수 있어요.
  const hasNextAnniversary = useMemo(() => getMonthOccurrences(anniversaries, getNextMonth(), { holidays: showHolidays }).length > 0, [anniversaries, showHolidays]);
  const hasNextMonth = plannedExpenses.length > 0 || hasNextAnniversary;
  const months = useMemo(() => getMonthOptions(expenses, { withNextMonth: hasNextMonth }), [expenses, hasNextMonth, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const dateRange = useMemo(() => getDataDateRange(expenses), [expenses, today]); // eslint-disable-line react-hooks/exhaustive-deps
  // 지출 기록 창에서 고를 수 없는 날(두 달 전 1일보다 이른 날)은 추가 링크를 숨겨요.
  const addRange = getExpenseDateRange();
  const canAddOnSelected = selectedDate && selectedDate >= addRange.min && selectedDate <= addRange.max;
  // 달력에서 날짜를 골라 뒀으면 기록 버튼도 그 날짜로 열어요(12/23 사용자). 기록할 수 없는 날이면 고르지 않았을 때처럼 오늘.
  const addExpense = () => onAddExpense(canAddOnSelected ? selectedDate : null);
  const monthLabel = formatShortMonth(month);
  // 고정 지출을 모두 끄면 다음 달은 목록에서 빠지니 이번 달로 돌아와요.
  useEffect(() => {
    if (!months.includes(month)) changeMonth(getCurrentMonth());
  }, [months.join(), month]); // eslint-disable-line react-hooks/exhaustive-deps

  const isCurrentMonth = month === getCurrentMonth();
  // PC 두 칸이면 왼쪽 칸이 비지 않게 달력을 늘 한 달 칸으로 펼쳐요(지출 내역 PC와 같음).
  const isSplit = useMediaQuery(SPLIT_UP);
  // 가족 기념일(DESIGN.md 3.18): 이번 달 화면은 오늘부터 30일 안, 다른 달은 그 달 기념일. 달력·목록 머리말엔 그 날 이름.
  const holidayOption = useMemo(() => ({ holidays: showHolidays }), [showHolidays]);
  const monthOccurrences = useMemo(() => getMonthOccurrences(anniversaries, month, holidayOption), [anniversaries, month, holidayOption]);
  const stripOccurrences = useMemo(() => (isCurrentMonth
    ? getOccurrences(anniversaries, today, addDays(today, UPCOMING_DAYS), holidayOption)
    : monthOccurrences), [anniversaries, isCurrentMonth, today, monthOccurrences, holidayOption]);
  const sheetOccurrences = useMemo(() => (isCurrentMonth
    ? getOccurrences(anniversaries, today, addDays(today, SHEET_DAYS), holidayOption)
    : monthOccurrences), [anniversaries, isCurrentMonth, today, monthOccurrences, holidayOption]);
  const monthExpected = monthOccurrences.reduce((sum, item) => sum + (item.date >= today ? item.expectedAmount || 0 : 0), 0);
  // 달력은 앞뒤 달로 넘어가니 앞뒤 1년치를 모아요.
  const dayAnniversaries = useMemo(() => groupByDate(getOccurrences(anniversaries, addDays(`${month}-01`, -400), addDays(`${month}-01`, 400), holidayOption)), [anniversaries, month, holidayOption]);
  // 다음 달 미리 보기: 쓴 돈과 섞이지 않게 '나갈 예정' 고정 지출만 보여줘요(뉴스티커·오도미터·각자 칸·어디에 썼을까요 숨김).
  const isPlanned = isFutureMonth(month);
  const plannedFixedTotal = plannedExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const plannedTotals = {};
  allPlanned.forEach((expense) => { plannedTotals[expense.date] = (plannedTotals[expense.date] || 0) + expense.amount; });
  const plannedDays = groupExpensesByDate(plannedExpenses);
  // 뉴스티커(DESIGN.md 3.31): 그달 문구 중 켜 둔 것만 돌아요. 켜 둔 문구가 하나도 안 나오는 달엔 나머지를 대신 보여줘요.
  const newsData = {
    month, monthLabel, isCurrent: isCurrentMonth, today, expenses, comparison, insights, topCategory, report,
    nextFixed: remaining[0], nextAnniversary: stripOccurrences[0], partner,
  };
  const newsLines = isPlanned ? [] : sortNews(getNewsLines(newsData), newsOrder);
  const pickedLines = newsLines.filter((line) => !newsOff.includes(line.key));
  const tickerNews = pickedLines.length ? pickedLines : newsLines;
  // 카드 순서(DESIGN.md 3.27): 길게 눌러 옮긴 대로. 카드가 옆 칸으로 가면 새로 그려지니 등장 효과도 다시 지켜봐요.
  const [cardLayout, setCardLayout] = useState(readCardLayout);
  const changeCardLayout = (next) => { setCardLayout(next); saveCardLayout(next); };
  const cardSides = `${isSplit}:${cardLayout.right.join()}`;
  // 최근 지출: 지출 내역 페이지와 같이 화면에 들어올 때(처음 열 때·스크롤·날짜 고를 때) 차례로 떠올라요.
  const listedKey = `${isPlanned ? 'planned' : selectedDate || 'recent'}:${listedRows.map((expense) => expense.id).join(',')}`;
  const recentRef = useRevealOnScroll([listedKey, cardSides]);

  return (
    <AppShell household={household} me={me} partner={partner} onAddExpense={addExpense}>
      {/* 카드를 길게 눌러 순서를 바꿔요. PC(넓은 화면)에서만 두 칸: 처음엔 왼쪽 머리말·뉴스티커·총액·달력, 오른쪽 지출 목록·어디에 썼을까요 */}
      <CardSorter
        layout={cardLayout}
        onLayoutChange={changeCardLayout}
        isSplit={isSplit}
        header={(
          <header className="page-header">
            <h1>대시보드</h1>
            <div className="page-header-end"><MonthNav months={months} value={month} onChange={changeMonth} /></div>
          </header>
        )}
      >
        {!isPlanned && (
        <SortCard id="ticker" title="뉴스티커">
          <NewsTicker key={month} lines={tickerNews} count={tickerLines} label={`${Number(month.slice(5))}월 뉴스티커`} onOpen={() => setNewsOpen(true)} />
        </SortCard>
        )}

        <SortCard id="total" title={isPlanned ? '나갈 예정 합계' : '함께 쓴 돈'}>
        {isPlanned ? (
          <section className="total-section is-planned" aria-labelledby="total-title">
            <div className="total-main">
              <h2 id="total-title" className="total-topline">{Number(month.slice(5))}월 나갈 예정</h2>
              <div className={`total-amount${stats.total >= LONG_AMOUNT ? ' is-long' : ''}`}>
                <span className="planned-amount">{formatCurrency(plannedFixedTotal + monthExpected)}</span>
                <span className="won-label">원</span>
              </div>
            </div>
            <div className="total-summary">
              {plannedExpenses.length > 0 && <p>고정 지출 <em>{plannedExpenses.length}건</em>이 반복일에 자동으로 기록돼요</p>}
              {monthExpected > 0 && <p>기념일 예상 <em>{formatWonShort(monthExpected)}</em>도 넣었어요</p>}
            </div>
          </section>
        ) : (
        <section className="total-section" aria-labelledby="total-title">
          <div className="total-head">
            <div className="total-main">
              <h2 id="total-title" className="total-topline">{partner && <PersonDots tone="both" />}함께 쓴 돈</h2>
              <div className={`total-amount${stats.total >= LONG_AMOUNT ? ' is-long' : ''}`}>
                <Odometer key={`${month}-${stats.total}`} value={stats.total} />
                <span className="won-label">원</span>
              </div>
            </div>
          </div>
          {isCurrentMonth && remaining.length > 0 && <NextFixed next={remaining[0]} count={remaining.length} onOpen={() => setFixedOpen(true)} />}
          <BudgetLine report={report} onOpen={() => setMonthTab('all')} onSet={canSetBudget ? () => setBudgetEditOpen(true) : undefined} />
          <div className="total-split">
            <button type="button" className="total-person is-mine" onClick={() => setMonthTab('me')} aria-haspopup="dialog">
              <SpendCard {...spendCards.me} rollKey={month} linked />
            </button>
            {ageOf('me')}
            {partner ? (<>
              <button type="button" className="total-person is-partner" onClick={() => setMonthTab('partner')} aria-haspopup="dialog">
                <SpendCard {...spendCards.partner} rollKey={month} linked />
              </button>
              {ageOf('partner')}
            </>) : (
              <Link className="total-person is-invite" to="/settings">
                <span className="total-person-name"><i />상대방</span>
                <span className="total-invite">초대하기<Icon name="chevronRight" size={14} strokeWidth={2.2} /></span>
              </Link>
            )}
          </div>
          <CommentaryToggle report={report} onOpenFixed={isCurrentMonth && remaining.length ? () => setLeftFixedOpen(true) : undefined} onEditBudget={!report.isPast && (report.budget || canSetBudget) ? () => setBudgetEditOpen(true) : undefined} />
        </section>
        )}
        </SortCard>

        {/* 오늘 날짜로 기록하는 칸이라 이번 달을 볼 때만 있어요 */}
        {isCurrentMonth && (
        <SortCard id="quick" title="빠른 입력">
          <QuickEntry onSave={onQuickSave} onDetail={onQuickDetail} />
        </SortCard>
        )}

        <SortCard id="anniversary" title="기념일">
        <AnniversaryStrip occurrences={stripOccurrences} today={today} isEmpty={isCurrentMonth && !anniversaries.length} onOpen={() => setAnniversaryOpen(true)} />
        </SortCard>

        <SortCard id="calendar" title="달력">
        <section className="calendar-section" aria-label={`${monthLabel} 달력`}>
          <MonthCalendar alwaysExpanded={isSplit} month={month} months={months} dateRange={dateRange} onMonthChange={changeMonth} dayTotals={dayTotals} dayPeople={dayPeople} dayHighlights={dayHighlights} plannedTotals={plannedTotals} dayAnniversaries={dayAnniversaries} dayRows={dayRows} selectedDate={selectedDate} onSelect={setSelectedDate} />
        </section>
        </SortCard>

        <SortCard id="recent" title={isPlanned ? '나갈 예정 목록' : '최근 지출'}>
        {isPlanned ? (
          <section className="recent-section planned-section">
            <div className="section-heading">
              <h2>{Number(month.slice(5))}월 나갈 예정</h2>
            </div>
            <p className="planned-note">{plannedExpenses.length ? '지난 금액 기준이라 달라질 수 있어요' : '나갈 고정 지출이 없어요'}</p>
            <div className="recent-days" key="planned" ref={recentRef}>
              <ExpenseDayList days={Object.entries(plannedDays)} dayNotes={dayAnniversaries} onEditExpense={onEditExpense} onStopRecurring={onStopRecurring} onNotify={notify} />
            </div>
          </section>
        ) : (
        <section className="recent-section">
          <div className="section-heading">
            <h2>{selectedDate ? `${selectedLabel} 지출` : '최근 지출'}{selectedDate && <AnniversaryNames className="section-anniversary" items={dayAnniversaries[selectedDate]} />}</h2>
            <Link className="text-link" to="/expenses">모두 보기<Icon name="chevronRight" size={14} strokeWidth={2.2} /></Link>
          </div>
          {/* 날짜를 바꾸면 목록을 새로 그려 항목이 다시 차례로 떠오르게 해요. */}
          <div className="recent-days" key={selectedDate || 'recent'} ref={recentRef}>
            <ExpenseDayList labelPlanned highlightId={highlightId} days={Object.entries(listedDays)} dayTotals={dayTotals} dayNotes={dayAnniversaries} onEditExpense={onEditExpense} onDeleteExpense={onDeleteExpense} onStopRecurring={onStopRecurring} onOpenCategory={(id, rowMonth) => setOpenCategory({ id, month: rowMonth })} onNotify={notify} />
            {!listed.length && (selectedDate ? (
              <div className="dashboard-empty" data-reveal>
                <p>{selectedLabel} ({formatWeekday(selectedDate).slice(0, 1)}) 에는 지출이 없어요</p>
                {canAddOnSelected && <button type="button" className="text-link" onClick={() => onAddExpense(selectedDate)}>지출 추가하기</button>}
              </div>
            ) : <p className="dashboard-empty" data-reveal>이 달에는 아직 기록이 없어요.</p>)}
            {canAddOnSelected && listed.length > 0 && (
              <div className="recent-add" data-reveal>
                <button type="button" className="text-link" onClick={() => onAddExpense(selectedDate)}>{selectedLabel} 지출 추가하기</button>
              </div>
            )}
          </div>
        </section>
        )}
        </SortCard>

        {!isPlanned && (
        <SortCard id="category" title="어디에 썼을까요">
          <CategoryBreakdown
            className="category-section"
            heading={<div className="section-heading"><h2>{isCurrentMonth ? '이번 달' : monthLabel} 어디에 썼을까요</h2></div>}
            expenses={expenses}
            month={month}
            view={categoryView}
            onViewChange={setCategoryView}
            onOpenCategory={(id) => setOpenCategory({ id, month })}
          />
        </SortCard>
        )}
      </CardSorter>
      {monthTab && <MonthSheet report={report} people={budgetPeople} cards={spendCards} initialTab={monthTab} expenses={expenses} plannedExpenses={allPlanned} onEditBudget={() => setBudgetEditOpen(true)} onClose={() => setMonthTab(null)} />}
      {openCategory && <CategorySheet categoryId={openCategory.id} month={openCategory.month} expenses={expenses} onClose={() => setOpenCategory(null)} />}
      {anniversaryOpen && <AnniversarySheet title={isCurrentMonth ? '다가오는 기념일' : `${Number(month.slice(5))}월 기념일`} occurrences={sheetOccurrences} anniversaries={anniversaries} holidays={showHolidays} month={sheetOccurrences[0]?.date.slice(0, 7) || month} today={today} onClose={() => setAnniversaryOpen(false)} />}
      {newsOpen && <NewsSheet lines={newsLines} reasonOf={(key) => getMissingReason(key, newsData)} count={tickerLines} onCountChange={changeTickerLines} off={newsOff} onOffChange={changeNewsOff} isCouple={Boolean(partner)} notify={notify} onClose={() => setNewsOpen(false)} />}
      {fixedOpen && <FixedExpenseSheet month={getCurrentMonth()} done={fixedDone} upcoming={remaining} onClose={() => setFixedOpen(false)} />}
      {leftFixedOpen && <FixedExpenseSheet month={getCurrentMonth()} title={`${Number(getCurrentMonth().slice(5))}월 남은 고정 지출`} done={[]} upcoming={remaining} onClose={() => setLeftFixedOpen(false)} />}
      {budgetEditOpen && (
        <BudgetSheet
          month={getCurrentMonth()}
          budget={getBudgetFor(budgets, getCurrentMonth())}
          reference={getBudgetReference({ month: getCurrentMonth(), expenses })}
          members={budgetMembers}
          onClose={() => setBudgetEditOpen(false)}
          onSave={async (amount) => {
            await onSaveBudget(getCurrentMonth(), amount);
            notify(amount ? '내 지출 예산을 정했어요.' : '내 지출 예산을 비웠어요.');
          }}
        />
      )}
      <button className="add-expense" aria-label="지출 추가하기" onClick={addExpense}><Icon name="plus" size={22} /><span>지출 추가하기</span></button>
    </AppShell>
  );
};

export default Dashboard;
