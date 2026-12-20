import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import ExpenseDayList from '../../components/expense/ExpenseDayList.jsx';
import { formatCurrency, formatWonApprox } from '../../utils/currency.js';
import { getCurrentMonth, getMonthOptions, getDataDateRange, isFutureMonth } from '../../utils/month.js';
import MonthNav from '../../components/common/MonthNav.jsx';
import useRevealOnScroll from '../../hooks/useRevealOnScroll.js';
import MonthCalendar from '../../components/common/MonthCalendar.jsx';
import SortTabs from '../../components/common/SortTabs.jsx';
import { addDays, getOccurrences, groupByDate } from '../../utils/anniversary.js';
import { createKoreanMatcher } from '../../utils/hangul.js';
import { isUsingKeyboard } from '../../hooks/useFocusReturn.js';

const SORT_OPTIONS = [{ value: 'latest', label: '최신순' }, { value: 'oldest', label: '오래된순' }, { value: 'amount', label: '고액순' }];

const Expenses = ({ expenses, plannedExpenses: allPlanned = [], anniversaries = [], showHolidays = true, household, me, partner, onAddExpense, onEditExpense, onDeleteExpense, onStopRecurring, highlightId }) => {
  // 카테고리 상세 시트의 '지출 내역에서 보기'로 오면 ?category=food&month=2026-12 로 그 카테고리·달을 골라 둬요.
  const [searchParams, setSearchParams] = useSearchParams();
  const [month, setMonth] = useState(() => (/^\d{4}-\d{2}$/.test(searchParams.get('month') || '') ? searchParams.get('month') : getCurrentMonth()));
  const [category, setCategory] = useState(() => (categories.some((item) => item.id === searchParams.get('category')) ? searchParams.get('category') : 'all'));
  useEffect(() => {
    if (searchParams.toString()) setSearchParams({}, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [person, setPerson] = useState('all');
  const [selectedDate, setSelectedDate] = useState(null);
  const [sort, setSort] = useState('latest'); // 목록 정렬: latest·oldest(날짜 묶음) / amount(한 줄씩 금액 큰 순)
  const changeMonth = (value) => { setMonth(value); setSelectedDate(null); };

  // 메모 검색(DESIGN.md 3.21): 평소엔 머리말의 돋보기만, 누르면 검색 칸이 펼쳐져요.
  // 글자를 넣으면 고른 달이 아니라 모든 기록에서 찾고(나갈 예정 제외), 칩·기록한 사람과 함께 걸러 달별로 묶어 보여줘요.
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputRef = useRef(null);
  const searchToggleRef = useRef(null);
  const deferredQuery = useDeferredValue(query.trim());
  const searching = searchOpen && Boolean(deferredQuery);
  // 휴대폰 키보드가 바로 뜨도록 누른 그 순간에 칸을 그리고 포커스를 줘요.
  const openSearch = () => { flushSync(() => setSearchOpen(true)); searchInputRef.current?.focus(); };
  const closeSearch = () => {
    const fromKeyboard = isUsingKeyboard();
    flushSync(() => { setSearchOpen(false); setQuery(''); });
    if (fromKeyboard) searchToggleRef.current?.focus();
  };
  const clearQuery = () => { setQuery(''); searchInputRef.current?.focus(); };
  const searchMatches = useMemo(() => {
    if (!deferredQuery) return [];
    const matches = createKoreanMatcher(deferredQuery);
    return expenses.filter((expense) => expense.merchant && matches(expense.merchant));
  }, [expenses, deferredQuery]);

  // 다음 달 미리 보기: 기록 대신 나갈 예정 고정 지출을 반복일 순서로 보여줘요(같은 필터 적용).
  const isPlanned = isFutureMonth(month);
  const matchesFilter = (expense) => (category === 'all' || expense.category === category) && (person === 'all' || expense.person === person);
  // 이번 달에 아직 반복일이 오지 않은 고정 지출도 그 날짜 자리에 흐리게 끼워요(합계에는 넣지 않아요).
  const monthPlanned = allPlanned.filter((expense) => expense.date.startsWith(month));
  const filtered = useMemo(() => (searching
    ? searchMatches.filter(matchesFilter).sort((a, b) => `${b.date} ${b.createdAt || b.time}`.localeCompare(`${a.date} ${a.createdAt || a.time}`))
    : isPlanned
    ? monthPlanned.filter(matchesFilter)
    : [...expenses.filter((expense) => expense.date.startsWith(month)), ...monthPlanned]
      .filter(matchesFilter)
      .sort((a, b) => `${b.date} ${b.createdAt || b.time}`.localeCompare(`${a.date} ${a.createdAt || a.time}`))), [expenses, allPlanned, isPlanned, category, person, month, searching, searchMatches]); // eslint-disable-line react-hooks/exhaustive-deps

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
  // 카테고리 칩: 앱의 기본 카테고리 순서 그대로, 이 달(사람 필터 적용) 기록이 없는 카테고리만 숨겨요. 고른 카테고리는 기록이 없어도 남겨요.
  const chipRows = useMemo(() => {
    const totals = {};
    (searching ? searchMatches : isPlanned ? monthPlanned : expenses.filter((expense) => expense.date.startsWith(month)))
      .filter((expense) => person === 'all' || expense.person === person)
      .forEach((expense) => { totals[expense.category] = (totals[expense.category] || 0) + expense.amount; });
    return categories
      .filter((item) => item.id in totals || item.id === category)
      .map((item) => ({ ...item, amount: totals[item.id] || 0 }));
  }, [expenses, allPlanned, isPlanned, month, person, category, searching, searchMatches]); // eslint-disable-line react-hooks/exhaustive-deps
  const chipTotal = chipRows.reduce((sum, item) => sum + item.amount, 0);
  // 칩을 고르면(지출 내역에서 보기로 골라진 채 열릴 때도) 칩 줄이 부드럽게 움직여 고른 칩을 가운데쯤 보여줘요(DESIGN.md 3.16).
  // 줄 끝에서는 더 못 가니 그만큼만. 모션 줄이기면 바로 옮겨요. PC 두 칸은 줄바꿈이라 스크롤할 게 없어요.
  const chipsRef = useRef(null);
  useEffect(() => {
    const box = chipsRef.current;
    const active = box?.querySelector('.category-chip.is-active');
    if (!active || box.scrollWidth <= box.clientWidth) return;
    const left = Math.min(box.scrollWidth - box.clientWidth, Math.max(0, active.offsetLeft - box.clientWidth / 2 + active.offsetWidth / 2));
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    box.scrollTo({ left, behavior: reduce ? 'auto' : 'smooth' });
  }, [category, chipRows.length]);
  const pickCategory = (id) => setCategory((current) => (current === id ? 'all' : id));
  const grouped = filtered.reduce((result, expense) => { (result[expense.date] ||= []).push(expense); return result; }, {});

  // 정렬: 오래된순은 날짜와 그날 항목을 뒤집고, 고액순은 묶음 없이 금액 큰 순(이번 달 '나갈 예정'은 아직 안 쓴 돈이라 빼요).
  const days = useMemo(() => {
    if (sort === 'amount') {
      return [['', filtered.filter((expense) => isPlanned || !expense.planned).sort((a, b) => b.amount - a.amount)]];
    }
    const entries = Object.entries(grouped);
    return sort === 'oldest' ? entries.reverse().map(([date, rows]) => [date, [...rows].reverse()]) : entries;
  }, [filtered, sort, isPlanned]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasRows = days.some(([, rows]) => rows.length);
  // 검색 결과는 달별로 묶어요: [[month, days, 합계, 건수], ...]. 고액순은 달 구분 없이 한 줄씩.
  const monthGroups = useMemo(() => {
    if (!searching || sort === 'amount') return [];
    const groups = [];
    days.forEach((entry) => {
      const key = entry[0].slice(0, 7);
      let group = groups[groups.length - 1];
      if (!group || group[0] !== key) { group = [key, [], 0, 0]; groups.push(group); }
      group[1].push(entry);
      entry[1].forEach((expense) => { group[2] += expense.amount; group[3] += 1; });
    });
    return groups;
  }, [days, searching, sort]);
  const thisYear = getCurrentMonth().slice(0, 4);
  const formatGroupMonth = (key) => (key.startsWith(thisYear) ? `${Number(key.slice(5))}월` : `${key.slice(0, 4)}년 ${Number(key.slice(5))}월`);

  const historyRef = useRevealOnScroll([filtered, sort, searching]);
  // 가족 기념일: 달력 하트·목록 머리말 이름(DESIGN.md 3.18)
  const dayAnniversaries = useMemo(() => groupByDate(getOccurrences(anniversaries, addDays(`${month}-01`, -400), addDays(`${month}-01`, 400), { holidays: showHolidays })), [anniversaries, month, showHolidays]);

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
    if (sort === 'amount') setSort('latest'); // 날짜로 옮기려면 날짜 묶음이 있어야 해요
    setSelectedDate(date);
  };
  useEffect(() => {
    if (!selectedDate || !historyRef.current) return;
    const nodes = [...historyRef.current.querySelectorAll('.history-day[data-date]')];
    const ordered = sort === 'oldest' ? nodes.reverse() : nodes;
    const target = ordered.find((node) => node.dataset.date <= selectedDate) || ordered[ordered.length - 1];
    if (!target) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, [selectedDate, month, sort]); // eslint-disable-line react-hooks/exhaustive-deps

  const myName = me?.nickname || '나';
  const partnerName = partner?.nickname || '상대방';

  return (
    <AppShell household={household} me={me} partner={partner} onAddExpense={onAddExpense}>
      <div className="dashboard inner-page expenses-page is-split">
        {/* PC(넓은 화면)에서만 두 칸: 왼쪽(스크롤해도 붙어 있음) 월 이동·요약·필터·달력, 오른쪽 날짜별 목록 */}
        <div className="split-main">
        <header className="page-header">
          <h1>지출 내역</h1>
          <div className="page-header-end">
            {/* 검색 칸이 열려 있으면 돋보기는 자리만 남겨요(검색 칸을 열어도 월 이동이 움직이지 않게). */}
            <button ref={searchToggleRef} type="button" className={`search-toggle${searchOpen ? ' is-hidden' : ''}`} aria-label="메모로 찾기" aria-hidden={searchOpen || undefined} tabIndex={searchOpen ? -1 : undefined} onClick={openSearch}>
              <Icon name="search" size={22} strokeWidth={2} />
            </button>
            {/* 찾는 중엔 모든 달에서 찾으니 월 이동은 자리만 두고 감춰요(머리말 높이가 흔들리지 않게). */}
            <div className={`month-nav-slot${searching ? ' is-hidden' : ''}`} aria-hidden={searching || undefined}>
              <MonthNav months={months} value={month} onChange={changeMonth} />
            </div>
          </div>
        </header>

        {searchOpen && (
          <div className="expense-search" role="search">
            <label className="search-field">
              <Icon name="search" size={18} strokeWidth={2} />
              <input
                ref={searchInputRef}
                type="search"
                enterKeyHint="search"
                value={query}
                placeholder="메모로 찾기 (예: 스타벅스)"
                aria-label="메모로 찾기"
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Escape') { event.preventDefault(); closeSearch(); } if (event.key === 'Enter') event.currentTarget.blur(); }}
              />
              {query && <button type="button" className="amount-clear" aria-label="지우기" onClick={clearQuery}><Icon name="close" size={16} strokeWidth={2.4} /></button>}
            </label>
            <button type="button" className="search-close" onClick={closeSearch}>닫기</button>
          </div>
        )}

        {!searching && (
        <div className="expense-summary">
          <div><span>{category === 'all' ? '건수' : getCategory(category).label}</span><b>{count}<small>건</small></b></div>
          <div><span>{isPlanned ? '나갈 예정' : '지출 합계'}</span><b>{formatCurrency(total)}<small>원</small></b></div>
          <button className="button-primary compact-button" onClick={onAddExpense}><Icon name="plus" size={17} /> 추가</button>
        </div>
        )}

        <section className="category-chips" aria-label="카테고리" ref={chipsRef}>
          <button type="button" className={`category-chip${category === 'all' ? ' is-active' : ''}`} aria-pressed={category === 'all'} onClick={() => setCategory('all')}>
            전체{chipTotal > 0 && <small>{formatWonApprox(chipTotal)}</small>}
          </button>
          {chipRows.map((item) => (
            <button key={item.id} type="button" className={`category-chip${category === item.id ? ' is-active' : ''}`} aria-pressed={category === item.id} style={{ '--category-color': item.color }} onClick={() => pickCategory(item.id)}>
              <i aria-hidden="true" />{item.label}{item.amount > 0 && <small>{formatWonApprox(item.amount)}</small>}
            </button>
          ))}
        </section>

        <section className="filter-panel" aria-label="지출 필터">
          <label>
            <span>기록한 사람</span>
            <select value={person} onChange={(event) => setPerson(event.target.value)}>
              <option value="all">모두</option>
              <option value="me">{myName}</option>
              <option value="partner">{partnerName}</option>
            </select>
          </label>
          {(category !== 'all' || person !== 'all') && <button className="filter-reset" onClick={() => { setCategory('all'); setPerson('all'); }}>초기화</button>}
        </section>

        {!searching && (
        <section className="calendar-section expenses-calendar" aria-label="달력">
          <MonthCalendar alwaysExpanded month={month} months={months} dateRange={getDataDateRange(expenses)} onMonthChange={changeMonth} dayTotals={dayTotals} dayPeople={dayPeople} plannedTotals={plannedTotals} dayAnniversaries={dayAnniversaries} selectedDate={selectedDate} onSelect={selectDate} />
        </section>
        )}
        </div>

        <div className="split-side">
        <section ref={historyRef} className="expense-history" aria-label="날짜별 지출 목록">
          {hasRows && (
            <div className={`history-toolbar${searching ? ' is-search' : ''}`}>
              {searching ? (
                <p className="search-summary" aria-live="polite"><b>{deferredQuery}</b> · {count}건 · {formatCurrency(total)}원</p>
              ) : isPlanned ? <p className="planned-note">지난 금액 기준이라 달라질 수 있어요</p> : <span />}
              <SortTabs options={SORT_OPTIONS} value={sort} onChange={setSort} label="지출 목록 정렬" />
            </div>
          )}
          {hasRows && monthGroups.length > 0 ? monthGroups.map(([key, monthDays, monthTotal, monthCount]) => (
            <Fragment key={key}>
              <div className="search-month" data-reveal>
                <h3>{formatGroupMonth(key)}</h3>
                <small>{monthCount}건 · {formatCurrency(monthTotal)}원</small>
              </div>
              <ExpenseDayList highlightId={highlightId} days={monthDays} dayNotes={dayAnniversaries} onEditExpense={onEditExpense} onDeleteExpense={onDeleteExpense} onStopRecurring={onStopRecurring} />
            </Fragment>
          )) : hasRows ? (
            <ExpenseDayList highlightId={highlightId} days={days} dayNotes={dayAnniversaries} flat={sort === 'amount'} showGaps={!isPlanned} onEditExpense={onEditExpense} onDeleteExpense={onDeleteExpense} onStopRecurring={onStopRecurring} />
          ) : (
            <div className="empty-state">
              {searching ? (
                <>
                  <h2>&apos;{deferredQuery}&apos; 기록이 없어요</h2>
                  <p>{category === 'all' && person === 'all' ? '다른 말로 찾아보세요.' : '카테고리나 기록한 사람을 바꿔 보세요.'}</p>
                  {(category !== 'all' || person !== 'all') && <button className="button-secondary" onClick={() => { setCategory('all'); setPerson('all'); }}>모두 보기</button>}
                </>
              ) : category === 'all' && person === 'all' ? (
                <>
                  <h2>{isPlanned ? '나갈 예정인 고정 지출이 없어요' : `${Number(month.slice(5))}월 기록이 아직 없어요`}</h2>
                  {!isPlanned && <p>쓴 돈을 바로 적어 두면 둘이 함께 볼 수 있어요.</p>}
                  {!isPlanned && <button className="button-secondary" onClick={onAddExpense}>지출 기록하기</button>}
                </>
              ) : (
                <>
                  <h2>조건에 맞는 지출이 없어요</h2>
                  <p>카테고리나 기록한 사람을 바꿔 보세요.</p>
                  <button className="button-secondary" onClick={() => { setCategory('all'); setPerson('all'); }}>모두 보기</button>
                </>
              )}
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
