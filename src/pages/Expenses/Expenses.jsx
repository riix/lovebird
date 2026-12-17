import { useEffect, useMemo, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { categories } from '../../constants/categories.js';
import ExpenseDayList from '../../components/expense/ExpenseDayList.jsx';
import { formatCurrency } from '../../utils/currency.js';
import { getCurrentMonth, getMonthOptions, getDataDateRange, isFutureMonth } from '../../utils/month.js';
import MonthNav from '../../components/common/MonthNav.jsx';
import useRevealOnScroll from '../../hooks/useRevealOnScroll.js';
import MonthCalendar from '../../components/common/MonthCalendar.jsx';

const Expenses = ({ expenses, plannedExpenses: allPlanned = [], household, me, partner, onAddExpense, onEditExpense, onDeleteExpense, onStopRecurring }) => {
  const [month, setMonth] = useState(getCurrentMonth);
  const [category, setCategory] = useState('all');
  const [person, setPerson] = useState('all');
  const [selectedDate, setSelectedDate] = useState(null);
  const changeMonth = (value) => { setMonth(value); setSelectedDate(null); };

  // 다음 달 미리 보기: 기록 대신 나갈 예정 고정 지출을 반복일 순서로 보여줘요(같은 필터 적용).
  const isPlanned = isFutureMonth(month);
  const matchesFilter = (expense) => (category === 'all' || expense.category === category) && (person === 'all' || expense.person === person);
  // 이번 달에 아직 반복일이 오지 않은 고정 지출도 그 날짜 자리에 흐리게 끼워요(합계에는 넣지 않아요).
  const monthPlanned = allPlanned.filter((expense) => expense.date.startsWith(month));
  const filtered = useMemo(() => (isPlanned
    ? monthPlanned.filter(matchesFilter)
    : [...expenses.filter((expense) => expense.date.startsWith(month)), ...monthPlanned]
      .filter(matchesFilter)
      .sort((a, b) => `${b.date} ${b.createdAt || b.time}`.localeCompare(`${a.date} ${a.createdAt || a.time}`))), [expenses, allPlanned, isPlanned, category, person, month]); // eslint-disable-line react-hooks/exhaustive-deps

  const total = filtered.reduce((sum, expense) => sum + (isPlanned || !expense.planned ? expense.amount : 0), 0);
  const count = isPlanned ? filtered.length : filtered.filter((expense) => !expense.planned).length;
  const months = getMonthOptions(expenses, { withNextMonth: allPlanned.some((expense) => isFutureMonth(expense.date.slice(0, 7))) });
  // 고정 지출을 모두 끄면 다음 달은 목록에서 빠지니 이번 달로 돌아와요.
  useEffect(() => {
    if (!months.includes(month)) changeMonth(getCurrentMonth());
  }, [months.join(), month]); // eslint-disable-line react-hooks/exhaustive-deps
  const plannedTotals = useMemo(() => {
    const totals = {};
    allPlanned.filter(matchesFilter).forEach((expense) => { totals[expense.date] = (totals[expense.date] || 0) + expense.amount; });
    return totals;
  }, [allPlanned, category, person]); // eslint-disable-line react-hooks/exhaustive-deps
  const grouped = filtered.reduce((result, expense) => { (result[expense.date] ||= []).push(expense); return result; }, {});

  const historyRef = useRevealOnScroll([filtered]);

  // PC 왼쪽 달력: 카테고리·사람 필터를 따른 날짜별 합계와 기록한 사람
  const { dayTotals, dayPeople } = useMemo(() => {
    const totals = {};
    const people = {};
    expenses
      .filter((expense) => (category === 'all' || expense.category === category) && (person === 'all' || expense.person === person))
      .forEach((expense) => {
        totals[expense.date] = (totals[expense.date] || 0) + expense.amount;
        (people[expense.date] ||= {})[expense.person] = true;
      });
    return { dayTotals: totals, dayPeople: people };
  }, [expenses, category, person]);

  // 달력에서 날짜를 고르면 오른쪽 목록을 그날(없으면 그 전 가장 가까운 날)로 옮겨요.
  const selectDate = (date) => {
    if (date && !date.startsWith(month)) setMonth(date.slice(0, 7));
    setSelectedDate(date);
  };
  useEffect(() => {
    if (!selectedDate || !historyRef.current) return;
    const days = [...historyRef.current.querySelectorAll('.history-day[data-date]')];
    const target = days.find((node) => node.dataset.date <= selectedDate) || days[days.length - 1];
    if (!target) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, [selectedDate, month]); // eslint-disable-line react-hooks/exhaustive-deps

  const myName = me?.nickname || '나';
  const partnerName = partner?.nickname || '상대방';

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page expenses-page is-split">
        {/* PC(넓은 화면)에서만 두 칸: 왼쪽(스크롤해도 붙어 있음) 월 이동·요약·필터·달력, 오른쪽 날짜별 목록 */}
        <div className="split-main">
        <header className="page-header">
          <div>
            <div className="eyebrow"><span className="live-dot" /> 함께 보는 기록</div>
            <h1>지출 내역</h1>
            <p>각자 쓴 돈을 날짜별로 확인해요.</p>
          </div>
          <MonthNav months={months} value={month} onChange={changeMonth} />
        </header>

        <div className="expense-summary">
          <div><span>필터 결과</span><b>{count}<small>건</small></b></div>
          <div><span>{isPlanned ? '나갈 예정' : '지출 합계'}</span><b>{formatCurrency(total)}<small>원</small></b></div>
          <button className="button-primary compact-button" onClick={onAddExpense}><Icon name="plus" size={17} /> 추가</button>
        </div>

        <section className="filter-panel" aria-label="지출 필터">
          <label>
            <span>카테고리</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="all">전체 카테고리</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label>
            <span>기록한 사람</span>
            <select value={person} onChange={(event) => setPerson(event.target.value)}>
              <option value="all">모두</option>
              <option value="me">{myName}</option>
              <option value="partner">{partnerName}</option>
            </select>
          </label>
          <button className="filter-reset" onClick={() => { setCategory('all'); setPerson('all'); }}>초기화</button>
        </section>

        <section className="calendar-section expenses-calendar" aria-label="달력">
          <MonthCalendar alwaysExpanded month={month} months={months} dateRange={getDataDateRange(expenses)} onMonthChange={changeMonth} dayTotals={dayTotals} dayPeople={dayPeople} plannedTotals={plannedTotals} selectedDate={selectedDate} onSelect={selectDate} />
        </section>
        </div>

        <div className="split-side">
        <section ref={historyRef} className="expense-history" aria-label="날짜별 지출 목록">
          {isPlanned && Object.keys(grouped).length > 0 && <p className="planned-note">지난 금액 기준이라 달라질 수 있어요</p>}
          {Object.keys(grouped).length ? (
            <ExpenseDayList days={Object.entries(grouped)} showGaps={!isPlanned} onEditExpense={onEditExpense} onDeleteExpense={onDeleteExpense} onStopRecurring={onStopRecurring} />
          ) : (
            <div className="empty-state">
              <span className="empty-mark">○</span>
              <h2>조건에 맞는 지출이 없어요</h2>
              <p>카테고리나 기록한 사람을 바꿔서 다시 살펴보세요.</p>
              <button className="button-secondary" onClick={() => { setCategory('all'); setPerson('all'); }}>필터 초기화</button>
            </div>
          )}
        </section>

        {/* 지출 내역 하단 안내(DESIGN.md 3.13). 문구는 실제 규칙과 같아야 해요: 기록 창 getExpenseDateRange, 자동 기록 cron(한국 0시 5분), getRecurringDate, getPlannedExpenses. */}
        <footer className="dashboard-footer expenses-footer">
          <span>지출은 두 달 전 1일부터 이번 달 말일까지 기록할 수 있어요.</span>
          <span><span className="footer-icon" role="img" aria-label="↻"><Icon name="repeat" size={12} strokeWidth={2} /></span> 표시는 매달 반복되는 고정 지출이에요. 반복일 새벽에 자동으로 기록돼요.</span>
          <span>흐린 &apos;나갈 예정&apos;은 아직 나가지 않은 고정 지출이라 합계에 들어가지 않아요.</span>
          <span>31일처럼 없는 날이 있는 달에는 말일에 기록돼요.</span>
          <span>고정 지출이 있으면 다음 달까지 미리 볼 수 있어요.</span>
        </footer>
        </div>
      </div>
      <button className="add-expense" aria-label="지출 추가" onClick={onAddExpense}><Icon name="plus" size={22} /><span>지출 기록</span></button>
    </AppShell>
  );
};

export default Expenses;
