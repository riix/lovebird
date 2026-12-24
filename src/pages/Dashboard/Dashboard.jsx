import { useEffect, useMemo, useState } from 'react';
import useMediaQuery, { SPLIT_UP } from '../../hooks/useMediaQuery.js';
import { Link } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import { formatCurrency, formatWon, formatWonShort, formatWonApprox } from '../../utils/currency.js';
import { byNewest, getDayTotals, groupExpensesByDate, getExpenseStats, getCategoryComparison, getDaysSinceLastRecord, getMonthInsights, getPersonDayTotal } from '../../utils/expenseStats.js';
import { prefersReducedMotion } from '../../utils/motion.js';
import { getCurrentMonth, formatShortMonth, getMonthOptions, getDataDateRange, getExpenseDateRange, getNextMonth, isFutureMonth, localToday, WEEKDAYS } from '../../utils/month.js';
import { getBudgetFor, getBudgetLeft, getBudgetPeople, getBudgetReference, getCommentary, getMonthReport, signOf } from '../../utils/report.js';
import BudgetSheet from '../../components/report/BudgetSheet.jsx';
import Odometer from '../../components/common/Odometer.jsx';
import PersonDots from '../../components/common/PersonDots.jsx';
import SpendCard, { LONG_AMOUNT } from '../../components/report/SpendCard.jsx';
import MonthSheet from '../../components/report/MonthSheet.jsx';
import BudgetOutlook from '../../components/report/BudgetOutlook.jsx';
import BudgetCalc from '../../components/report/BudgetCalc.jsx';
import Commentary from '../../components/report/Commentary.jsx';
import FixedExpenseSheet from '../../components/expense/FixedExpenseSheet.jsx';
import CategorySheet from '../../components/expense/CategorySheet.jsx';
import CategoryTrend from '../../components/expense/CategoryTrend.jsx';
import MonthNav from '../../components/common/MonthNav.jsx';
import ExpenseDayList from '../../components/expense/ExpenseDayList.jsx';
import useRevealOnScroll from '../../hooks/useRevealOnScroll.js';
import MonthCalendar from '../../components/common/MonthCalendar.jsx';
import useInView from '../../hooks/useInView.js';
import CardSorter, { SortCard } from '../../components/common/CardSorter.jsx';
import { readCardLayout, saveCardLayout } from '../../utils/screenOrder.js';
import AnniversaryStrip from '../../components/anniversary/AnniversaryStrip.jsx';
import AnniversaryNames from '../../components/anniversary/AnniversaryNames.jsx';
import AnniversarySheet from '../../components/anniversary/AnniversarySheet.jsx';
import { addDays, daysBetween, getLinkedSpending, getMonthOccurrences, getOccurrences, groupByDate } from '../../utils/anniversary.js';

const TotalTrend = ({ result }) => {
  if (result.status === 'previous') return <>지난달 한 달은 <em>{formatCurrency(result.amount)}원</em> 썼어요</>;
  if (result.status === 'same') return <>지난달과 같아요</>;
  const isUp = result.status === 'up';
  return (
    <span className={`total-trend ${isUp ? 'is-up' : 'is-down'}`}>
      <Icon name={isUp ? 'trendUp' : 'trendDown'} size={14} strokeWidth={2} />
      지난달보다 <em>{result.percent}% {isUp ? '늘었어요' : '줄었어요'}</em>
    </span>
  );
};

const TICKER_MS = 3200;
// 총액 아래 한 줄 요약: 지난달 대비, 가장 많이 쓴 카테고리, 하루 평균 등을 차례로 아래→위로 굴려 보여줘요.
// 모션 줄이기면 굴리지 않고 앞의 두 줄만 함께 보여줘요.
const STATIC_LINES = 2;
const SummaryTicker = ({ lines }) => {
  const [index, setIndex] = useState(0);
  const [reduceMotion] = useState(prefersReducedMotion);
  useEffect(() => {
    setIndex(0);
    if (reduceMotion || lines.length < 2) return undefined;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % lines.length), TICKER_MS);
    return () => window.clearInterval(timer);
  }, [lines.length, reduceMotion]);
  if (reduceMotion || lines.length < 2) {
    return <div className="total-summary is-static">{lines.slice(0, STATIC_LINES).map((line) => <p key={line.key}>{line.node}</p>)}</div>;
  }
  const current = lines[index % lines.length];
  return (
    <div className="total-summary" aria-live="off">
      <p key={`${current.key}-${index}`}>{current.node}</p>
    </div>
  );
};

// 총액 아래 다음 고정 지출 한 줄: '3일 뒤 관리비 414,370원이 나가요 · 남은 2건 ›'. 누르면 이번 달 고정 지출 시트.
const formatDaysUntil = (date) => {
  const days = daysBetween(localToday(), date);
  if (days <= 0) return '오늘';
  if (days === 1) return '내일';
  return `${days}일 뒤`;
};
const NextFixed = ({ next, count, onOpen }) => (
  <button type="button" className="total-remaining" onClick={onOpen} aria-haspopup="dialog">
    <span><em>{formatDaysUntil(next.date)}</em> {next.merchant} {formatCurrency(next.amount)}원이 나가요{count > 1 && <> · 남은 {count}건</>}</span>
    <Icon name="chevronRight" size={14} strokeWidth={2.2} />
  </button>
);

// 총액 카드의 예산 줄(DESIGN.md 3.25): 막대(쓴 돈 진하게, 이번 달 남은 고정 지출 옅게) + '예산에서 남은 돈 2,788,330원 ›'. 누르면 한 달 시트 '함께'.
// 예산은 각자 칸을 눌러 여는 한 달 시트의 내 탭에서 바꿔요(12/23 사용자).
// 예산이 없으면 빈 막대로 자리를 지키고(12/23 사용자), 이번 달은 '이번 달 예산 정하기'(바로 적는 시트), 지난달은 '예산 없음'.
const BudgetLine = ({ report, onOpen, onSet }) => {
  const { budget } = report;
  if (!budget) {
    return (
      <button type="button" className={`total-budget ${report.isPast ? 'is-none' : 'is-empty'}`} onClick={report.isPast ? onOpen : onSet} aria-haspopup="dialog">
        <span className="total-budget-bar" aria-hidden="true" />
        <span className="total-budget-text">
          {report.isPast ? <><span>예산에서 남은 돈</span><b>예산 없음</b></> : <span>이번 달 예산 정하기</span>}
          <Icon name="chevronRight" size={16} strokeWidth={2.2} />
        </span>
      </button>
    );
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
// 각자 칸 아래 '해설 보기 ⌄'(12/23 사용자 '토글로'): 펼치면 두 사람을 합친 계산 → 해설 문장 → '전망' 표와 문장(12/23 사용자 '전망도 포함'·'전망표도 대시보드에'. 지난달은 전망 없이 해설만). 접힘이 기본이고, 펼쳐 둔 경우만 기기에 저장해요.
const COMMENTARY_KEY = 'inko.commentaryOpen';
const readCommentaryOpen = () => { try { return window.localStorage.getItem(COMMENTARY_KEY) === '1'; } catch { return false; } };
const CommentaryToggle = ({ report }) => {
  const [open, setOpen] = useState(readCommentaryOpen);
  const parts = useMemo(() => getCommentary(report), [report]);
  const toggle = () => {
    const next = !open;
    setOpen(next);
    try { if (next) window.localStorage.setItem(COMMENTARY_KEY, '1'); else window.localStorage.removeItem(COMMENTARY_KEY); } catch { /* 무시 */ }
  };
  return (
    <div className={`total-commentary${open ? ' is-open' : ''}`}>
      <button type="button" className="text-link" onClick={toggle} aria-expanded={open} aria-controls="total-commentary-text">{open ? '해설 접기' : '해설 보기'}<Icon name="chevronDown" size={16} strokeWidth={2.2} /></button>
      <div className="total-commentary-body" id="total-commentary-text"><div>
        <BudgetCalc report={report} />
        <Commentary parts={parts} />
        <BudgetOutlook report={report} />
      </div></div>
    </div>
  );
};

const UPCOMING_DAYS = 30; // 이번 달 화면의 기념일 줄: 오늘부터 30일 안
const CATEGORY_LIMIT = 5; // 어디에 썼을까요: 먼저 보여 주는 카테고리 수
const SHEET_DAYS = 365; // 이번 달 화면의 기념일 시트: 앞으로 1년

const Dashboard = ({ expenses, plannedExpenses: allPlanned = [], anniversaries = [], showHolidays = true, budgets = [], userId, onSaveBudget, notify, household, me, partner, onAddExpense, onEditExpense, onDeleteExpense, onStopRecurring, highlightId }) => {
  const [month, setMonth] = useState(getCurrentMonth);
  const [selectedDate, setSelectedDate] = useState(null);
  const [fixedOpen, setFixedOpen] = useState(false);
  const [budgetEditOpen, setBudgetEditOpen] = useState(false); // 한 달 지출 예산 적는 시트
  const [monthTab, setMonthTab] = useState(null); // 한 달 시트를 여는 탭: 'all' | 'me' | 'partner'
  const [openCategory, setOpenCategory] = useState(null); // 카테고리 상세 시트 { id, month }
  const [compareOn, setCompareOn] = useState(false); // 어디에 썼을까요: 지난달 막대 함께 보기
  const [categoriesOpen, setCategoriesOpen] = useState(false); // 어디에 썼을까요: 5개 뒤 나머지 펼치기(저장하지 않아 다시 열면 접힘)
  const [anniversaryOpen, setAnniversaryOpen] = useState(false);
  const changeMonth = (value) => { setMonth(value); setSelectedDate(null); };
  // 오늘 날짜를 기준으로 비교·요약하니 날이 바뀌면 다시 구해요.
  const today = localToday();
  const stats = useMemo(() => getExpenseStats(expenses, month), [expenses, month]);
  const comparison = useMemo(() => getCategoryComparison(expenses, month), [expenses, month, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const totalTrend = comparison.total;
  // 지출 예산(DESIGN.md 3.25): 고른 달의 예산에서 남은 돈. 다음 달 미리 보기에는 안 보여요.
  const report = useMemo(() => getMonthReport({ month, today, expenses, plannedExpenses: allPlanned, budgets }), [month, today, expenses, allPlanned, budgets]);
  const budgetMembers = useMemo(() => [
    me && { id: userId, name: me.nickname, tone: 'me' },
    partner && { id: partner.id, name: partner.nickname, tone: 'partner' },
  ].filter(Boolean), [me, partner, userId]);
  const budgetPeople = useMemo(() => getBudgetPeople({ report, members: budgetMembers, expenses, plannedExpenses: allPlanned }), [report, budgetMembers, expenses, allPlanned]);
  const insights = useMemo(() => getMonthInsights(expenses, month), [expenses, month, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const recordAge = useMemo(() => ({
    me: getDaysSinceLastRecord(expenses, 'me'),
    partner: getDaysSinceLastRecord(expenses, 'partner'),
  }), [expenses, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const categoryRows = categories
    .map((category) => ({ ...category, amount: stats.categories[category.id] || 0 }))
    .filter((category) => category.amount)
    .sort((a, b) => b.amount - a.amount);
  const topCategory = categoryRows[0] ? getCategory(categoryRows[0].id) : null;
  // 지난달과 비교(DESIGN.md 3.16): 켜기 전엔 지난달 이야기가 없고, 켜면 지난달 막대와 금액·차이가 아래에 붙고, 지난달에만 쓴 카테고리도 0원으로 목록 끝에 나와요.
  const comparing = compareOn && comparison.hasHistory;
  const previousOnlyRows = comparing ? categories
    .map((category) => ({ ...category, amount: 0 }))
    .filter((category) => !stats.categories[category.id] && comparison.previousAmount(category.id))
    .sort((a, b) => comparison.previousAmount(b.id) - comparison.previousAmount(a.id)) : [];
  const shownCategoryRows = [...categoryRows, ...previousOnlyRows];
  // 비교 중엔 두 달을 통틀어 가장 큰 금액이 막대 끝이고, 작은 금액도 차이가 보이게 최소 길이를 줄여요.
  const maxCategory = Math.max(1, ...shownCategoryRows.map((category) => Math.max(category.amount, comparing ? comparison.previousAmount(category.id) : 0)));
  const barWidth = (amount) => (amount ? `${Math.min(100, Math.max(comparing ? 2 : 8, (amount / maxCategory) * 100))}%` : 0);
  // 많이 쓴 5개만 먼저, 나머지는 '4개 더 보기'로 펼쳐요(12/24 사용자). 막대 길이는 접힌 줄까지 모두 견준 값이라 펼쳐도 그대로예요.
  const moreCategoryRows = shownCategoryRows.slice(CATEGORY_LIMIT);
  const renderCategoryRow = (category, index) => (
    <button type="button" className="category-row" key={category.id} style={{ '--reveal-order': index }} onClick={() => setOpenCategory({ id: category.id, month })} aria-haspopup="dialog">
      <div className="category-main">
        <div className="category-label"><span className="category-bullet" style={{ backgroundColor: category.color }} />{category.label}<b>{formatCurrency(category.amount)}원</b></div>
        <div className="category-tracks">
          <div className="category-track"><span style={{ width: barWidth(category.amount), backgroundColor: category.color }} /></div>
          {comparison.hasHistory && <div className="category-track is-previous"><span style={{ width: comparing ? barWidth(comparison.previousAmount(category.id)) : 0, backgroundColor: category.color }} /></div>}
        </div>
      </div>
      {comparing && <CategoryTrend result={comparison.diff(category.id)} />}
      <span className="category-row-chevron" aria-hidden="true"><Icon name="chevronRight" size={16} strokeWidth={2.2} /></span>
    </button>
  );
  const meAmount = stats.people.me || 0;
  const partnerAmount = stats.people.partner || 0;
  // 각자 칸과 한 달 시트 맨 위 카드에 같은 값으로 써요. 혼자 쓰면 총액 카드의 예산 줄과 같은 내용이라 남은 돈·예산 안내 줄은 넣지 않아요.
  const cardOf = (tone, name, amount) => {
    const { budget = 0, left = null } = budgetPeople.find((person) => person.tone === tone) || {};
    return {
      name, tone, amount, budget,
      left: partner ? left : null,
      note: !partner || budget ? null : tone === 'me' && !report.isPast ? '예산을 정해 주세요' : '예산 없음',
      days: recordAge[tone], todayAmount: getPersonDayTotal(expenses, tone, today),
    };
  };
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
  // 날짜를 고르면 그날 지출 전부, 아니면 최근 5건. 날짜별로 묶고 합계는 그날 전체 지출이에요.
  const listed = selectedDate ? sorted.filter((expense) => expense.date === selectedDate) : sorted.slice(0, 5);
  const listedDays = groupExpensesByDate(listed);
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
  const spending = useMemo(() => getLinkedSpending(expenses, anniversaries), [expenses, anniversaries]);
  // 달력은 앞뒤 달로 넘어가니 앞뒤 1년치를 모아요.
  const dayAnniversaries = useMemo(() => groupByDate(getOccurrences(anniversaries, addDays(`${month}-01`, -400), addDays(`${month}-01`, 400), holidayOption)), [anniversaries, month, holidayOption]);
  // 다음 달 미리 보기: 쓴 돈과 섞이지 않게 '나갈 예정' 고정 지출만 보여줘요(오도미터·회전 문구·각자 칸·어디에 썼을까요 숨김).
  const isPlanned = isFutureMonth(month);
  const plannedFixedTotal = plannedExpenses.reduce((sum, expense) => sum + expense.amount, 0);
  const plannedTotals = {};
  allPlanned.forEach((expense) => { plannedTotals[expense.date] = (plannedTotals[expense.date] || 0) + expense.amount; });
  const plannedDays = groupExpensesByDate(plannedExpenses);
  // 지난달 기록이 없으면 비교 문구는 넣지 않아요('어디에 썼을까요' 제목 옆에 한 번만 보여요).
  const summaryLines = totalTrend.status === 'no-history' ? [] : [{ key: 'trend', node: <TotalTrend result={totalTrend} /> }];
  if (topCategory) {
    summaryLines.push({ key: 'top', node: <>{isCurrentMonth ? '이번 달' : `${monthLabel}엔`} <em style={{ color: topCategory.color }}>{topCategory.label}</em>에서 가장 많이 썼어요</> });
  }
  // 고정 지출: 이미 기록된 자동 기록만 더해요(예정 금액은 세지 않음). 없으면 건너뛰어요.
  const fixedTotal = expenses
    .filter((expense) => expense.recurringId && expense.date.startsWith(month))
    .reduce((sum, expense) => sum + expense.amount, 0);
  if (fixedTotal) {
    summaryLines.push({ key: 'fixed', node: <>{isCurrentMonth ? '이번 달' : monthLabel} 고정 지출 <em>{formatWonShort(fixedTotal)}</em></> });
  }
  const periodLabel = isCurrentMonth ? '이번 달' : `${monthLabel}엔`;
  const spendVerb = isCurrentMonth ? '써요' : '썼어요';
  if (insights.dailyAverage) {
    summaryLines.push({ key: 'daily', node: <>하루 평균 <em>{formatWon(Math.round(insights.dailyAverage / 100) * 100)}</em> 썼어요</> });
  }
  if (insights.forecast) {
    summaryLines.push({ key: 'forecast', node: <>이대로면 이번 달 <em>{formatWonApprox(insights.forecast)}</em>쯤 써요</> });
  }
  if (insights.biggest) {
    const { date, merchant, amount } = insights.biggest;
    summaryLines.push({ key: 'biggest', node: <>가장 큰 지출은 {Number(date.slice(5, 7))}/{Number(date.slice(8))} {merchant} <em>{formatWonShort(amount)}</em>이에요</> });
  }
  if (partner && insights.share) {
    const { person, percent } = insights.share;
    summaryLines.push({ key: 'share', node: person === 'both'
      ? <>{isCurrentMonth ? '이번 달은' : periodLabel} 둘이 <em>똑같이</em> 냈어요</>
      : <>{isCurrentMonth ? '이번 달은' : periodLabel} {person === 'me' ? '내가' : `${partner.nickname}님이`} <em>{percent}%</em> 냈어요</> });
  }
  if (insights.topWeekday !== null) {
    summaryLines.push({ key: 'weekday', node: <><em>{insights.topWeekday === 'weekend' ? '주말' : `${WEEKDAYS[insights.topWeekday]}요일`}</em>에 가장 많이 {spendVerb}</> });
  }
  if (insights.noSpendDays) {
    summaryLines.push({ key: 'nospend', node: <>{periodLabel} 지출 없는 날이 <em>{insights.noSpendDays}일</em>{isCurrentMonth ? '이에요' : '이었어요'}</> });
  }
  // 카드 순서(DESIGN.md 3.27): 길게 눌러 옮긴 대로. 카드가 옆 칸으로 가면 새로 그려지니 등장 효과도 다시 지켜봐요.
  const [cardLayout, setCardLayout] = useState(readCardLayout);
  const changeCardLayout = (next) => { setCardLayout(next); saveCardLayout(next); };
  const cardSides = `${isSplit}:${cardLayout.right.join()}`;
  const [categoryRef, categoryInView] = useInView({ watch: cardSides });
  // 최근 지출: 지출 내역 페이지와 같이 화면에 들어올 때(처음 열 때·스크롤·날짜 고를 때) 차례로 떠올라요.
  const listedKey = `${isPlanned ? 'planned' : selectedDate || 'recent'}:${listed.map((expense) => expense.id).join(',')}`;
  const recentRef = useRevealOnScroll([listedKey, cardSides]);
  const revealClass = (inView) => `chart-reveal${inView ? ' is-inview' : ''}`;


  return (
    <AppShell household={household} me={me} partner={partner} onAddExpense={addExpense}>
      {/* 카드를 길게 눌러 순서를 바꿔요. PC(넓은 화면)에서만 두 칸: 처음엔 왼쪽 머리말·총액·달력, 오른쪽 지출 목록·어디에 썼을까요 */}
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
        <SortCard id="total" title={isPlanned ? '나갈 예정 합계' : '함께 쓴 돈'}>
        {isPlanned ? (
          <section className="total-section is-planned" aria-labelledby="total-title">
            <div className="total-main">
              <span id="total-title" className="total-topline">{Number(month.slice(5))}월 나갈 예정</span>
              <div className={`total-amount${stats.total >= LONG_AMOUNT ? ' is-long' : ''}`}>
                <span className="planned-amount">{formatCurrency(plannedFixedTotal + monthExpected)}</span>
                <span className="won-label">원</span>
              </div>
            </div>
            <div className="total-summary is-static">
              {plannedExpenses.length > 0 && <p>고정 지출 <em>{plannedExpenses.length}건</em>이 반복일에 자동으로 기록돼요</p>}
              {monthExpected > 0 && <p>기념일 예상 <em>{formatWonShort(monthExpected)}</em>도 넣었어요</p>}
            </div>
          </section>
        ) : (
        <section className="total-section" aria-labelledby="total-title">
          <div className="total-head">
            <div className="total-main">
              <span id="total-title" className="total-topline">{partner && <PersonDots tone="both" />}함께 쓴 돈</span>
              <div className={`total-amount${stats.total >= LONG_AMOUNT ? ' is-long' : ''}`}>
                <Odometer key={`${month}-${stats.total}`} value={stats.total} />
                <span className="won-label">원</span>
              </div>
            </div>
          </div>
          {isCurrentMonth && remaining.length > 0 && <NextFixed next={remaining[0]} count={remaining.length} onOpen={() => setFixedOpen(true)} />}
          <SummaryTicker key={month} lines={summaryLines} />
          <BudgetLine report={report} onOpen={() => setMonthTab('all')} onSet={() => setBudgetEditOpen(true)} />
          <div className="total-split">
            <button type="button" className="total-person is-mine" onClick={() => setMonthTab('me')} aria-haspopup="dialog">
              <SpendCard {...spendCards.me} rollKey={month} linked />
            </button>
            {partner ? (
              <button type="button" className="total-person is-partner" onClick={() => setMonthTab('partner')} aria-haspopup="dialog">
                <SpendCard {...spendCards.partner} rollKey={month} linked />
              </button>
            ) : (
              <Link className="total-person is-invite" to="/settings">
                <span className="total-person-name"><i />상대방</span>
                <span className="total-invite">초대하기</span>
              </Link>
            )}
          </div>
          <CommentaryToggle report={report} />
        </section>
        )}
        </SortCard>

        <SortCard id="anniversary" title="기념일">
        <AnniversaryStrip occurrences={stripOccurrences} today={today} spending={spending} isEmpty={isCurrentMonth && !anniversaries.length} onOpen={() => setAnniversaryOpen(true)} />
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
            <Link className="text-link" to="/expenses">전체 보기</Link>
          </div>
          {/* 날짜를 바꾸면 목록을 새로 그려 항목이 다시 차례로 떠오르게 해요. */}
          <div className="recent-days" key={selectedDate || 'recent'} ref={recentRef}>
            <ExpenseDayList highlightId={highlightId} days={Object.entries(listedDays)} dayTotals={dayTotals} dayNotes={dayAnniversaries} onEditExpense={onEditExpense} onDeleteExpense={onDeleteExpense} onStopRecurring={onStopRecurring} onOpenCategory={(id, rowMonth) => setOpenCategory({ id, month: rowMonth })} onNotify={notify} />
            {!listed.length && (selectedDate ? (
              <div className="dashboard-empty" data-reveal>
                <p>{selectedLabel} ({formatWeekday(selectedDate).slice(0, 1)}) 에는 지출이 없어요</p>
                {canAddOnSelected && <button type="button" className="text-link" onClick={() => onAddExpense(selectedDate)}>지출 기록하기</button>}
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
          <section ref={categoryRef} className={`category-section ${revealClass(categoryInView)}`}>
            <div className="section-heading">
              <h2>{isCurrentMonth ? '이번 달' : monthLabel} 어디에 썼을까요</h2>
              {comparison.hasHistory
                ? <button type="button" className="text-link pill-link compare-toggle" aria-pressed={comparing} onClick={() => setCompareOn((value) => !value)}>지난달과 비교</button>
                : <span className="section-note">지난달 기록이 없어요</span>}
            </div>
            <div className={`category-list${comparing ? ' is-comparing' : ''}`}>
              {shownCategoryRows.slice(0, CATEGORY_LIMIT).map(renderCategoryRow)}
              {moreCategoryRows.length > 0 && (
                <div className={`category-more${categoriesOpen ? ' is-open' : ''}`}>
                  <div className="category-more-rows" id="category-more-rows"><div>
                    {moreCategoryRows.map((category, index) => renderCategoryRow(category, CATEGORY_LIMIT + index))}
                  </div></div>
                  <button type="button" className="text-link" onClick={() => setCategoriesOpen((value) => !value)} aria-expanded={categoriesOpen} aria-controls="category-more-rows">{categoriesOpen ? '접기' : `${moreCategoryRows.length}개 더 보기`}<Icon name="chevronDown" size={16} strokeWidth={2.2} /></button>
                </div>
              )}
              {!shownCategoryRows.length && <p className="dashboard-empty">지출을 기록하면 어디에 썼는지 여기에 보여요.</p>}
            </div>
          </section>
        </SortCard>
        )}
      </CardSorter>
      {monthTab && <MonthSheet report={report} people={budgetPeople} cards={spendCards} initialTab={monthTab} expenses={expenses} plannedExpenses={allPlanned} onEditBudget={() => setBudgetEditOpen(true)} onClose={() => setMonthTab(null)} />}
      {openCategory && <CategorySheet categoryId={openCategory.id} month={openCategory.month} expenses={expenses} onClose={() => setOpenCategory(null)} />}
      {anniversaryOpen && <AnniversarySheet title={isCurrentMonth ? '다가오는 기념일' : `${Number(month.slice(5))}월 기념일`} occurrences={sheetOccurrences} today={today} spending={spending} onClose={() => setAnniversaryOpen(false)} />}
      {fixedOpen && <FixedExpenseSheet month={getCurrentMonth()} done={fixedDone} upcoming={remaining} onClose={() => setFixedOpen(false)} />}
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
      <button className="add-expense" aria-label="지출 추가" onClick={addExpense}><Icon name="plus" size={22} /><span>지출 기록</span></button>
    </AppShell>
  );
};

export default Dashboard;
