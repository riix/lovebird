import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useSearchParams } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import ExpenseDayList from '../../components/expense/ExpenseDayList.jsx';
import ListPdfButton from '../../components/expense/ListPdfButton.jsx';
import CategorySheet from '../../components/expense/CategorySheet.jsx';
import { formatCurrency, formatWon, formatWonApprox } from '../../utils/currency.js';
import { getCurrentMonth, formatMonth, formatShortMonth, getMonthOptions, getDataDateRange, getDefaultExpenseDate, getExpenseDateRange, isFutureMonth, localToday } from '../../utils/month.js';
import { byNewest, getDayTotals, groupExpensesByDate } from '../../utils/expenseStats.js';
import { flashHighlight, prefersReducedMotion } from '../../utils/motion.js';
import MonthNav from '../../components/common/MonthNav.jsx';
import useRevealOnScroll from '../../hooks/useRevealOnScroll.js';
import MonthCalendar from '../../components/common/MonthCalendar.jsx';
import SortTabs from '../../components/common/SortTabs.jsx';
import ResetButton from '../../components/common/ResetButton.jsx';
import { addDays, getOccurrences, groupByDate } from '../../utils/anniversary.js';
import { createKoreanMatcher } from '../../utils/hangul.js';
import { tip } from '../../utils/tooltip.js';
import useMediaQuery from '../../hooks/useMediaQuery.js';
import { TOUCH_DEVICE } from '../../hooks/useHoldToCopy.js';
import { isUsingKeyboard } from '../../hooks/useFocusReturn.js';

const PERSON_PARAMS = ['me', 'partner'];
const FIXED = 'fixed'; // '고정 지출' 칩: 카테고리 대신 매달 반복되는 지출만(자동 기록된 것 + 나갈 예정)
const SORT_OPTIONS = [{ value: 'latest', label: '최신순' }, { value: 'oldest', label: '오래된순' }, { value: 'amount', label: '고액순' }];

const Expenses = ({ expenses, plannedExpenses: allPlanned = [], anniversaries = [], showHolidays = true, household, me, partner, onAddExpense, onEditExpense, onDeleteExpense, onStopRecurring, highlightId, onNotify }) => {
  // 카테고리 상세 시트의 '지출 내역에서 보기'로 오면 ?category=food&month=2026-12, 대시보드 각자 시트에서 오면 ?person=me&month=2026-12 로 골라 둬요.
  const [searchParams, setSearchParams] = useSearchParams();
  const [month, setMonth] = useState(() => (/^\d{4}-\d{2}$/.test(searchParams.get('month') || '') ? searchParams.get('month') : getCurrentMonth()));
  const [category, setCategory] = useState(() => (categories.some((item) => item.id === searchParams.get('category')) ? searchParams.get('category') : 'all'));
  const [person, setPerson] = useState(() => (PERSON_PARAMS.includes(searchParams.get('person')) ? searchParams.get('person') : 'all'));
  const [selectedDate, setSelectedDate] = useState(null);
  const [sort, setSort] = useState('latest'); // 목록 정렬: latest·oldest(날짜 묶음) / amount(한 줄씩 금액 큰 순)
  const changeMonth = (value) => { setMonth(value); setSelectedDate(null); };
  const canAddOn = (date) => {
    const range = getExpenseDateRange();
    return Boolean(date) && date >= range.min && date <= range.max;
  };
  // 새 지출 창은 달력에서 고른 날짜로, 고르지 않았으면(기록할 수 없는 날이어도) 보고 있는 달로 열어요. 찾는 중엔 달이 감춰져 있으니 오늘로 열어요.
  const addExpense = () => onAddExpense(searching ? null : canAddOn(selectedDate) ? selectedDate : getDefaultExpenseDate(month));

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
    return expenses.filter((expense) => matches(expense.merchant) || (expense.detailLabel !== expense.categoryLabel && matches(expense.detailLabel)));
  }, [expenses, deferredQuery]);

  // 목록의 카테고리 아이콘을 누르면 그 지출이 있는 달의 카테고리 상세 시트({ id, month })
  const [openCategory, setOpenCategory] = useState(null);
  const openCategorySheet = (id, rowMonth) => setOpenCategory({ id, month: rowMonth });
  // 주소의 카테고리·달을 반영하고 주소는 비워요. 이 페이지에서 연 시트의 '지출 내역에서 보기'도 여기로 와서, 찾기와 사람 필터를 풀고 맨 위로 가요.
  useEffect(() => {
    if (!searchParams.toString()) return;
    const nextMonth = searchParams.get('month') || '';
    const nextCategory = searchParams.get('category');
    if (/^\d{4}-\d{2}$/.test(nextMonth)) changeMonth(nextMonth);
    if (categories.some((item) => item.id === nextCategory)) setCategory(nextCategory);
    setPerson(PERSON_PARAMS.includes(searchParams.get('person')) ? searchParams.get('person') : 'all');
    setSearchOpen(false);
    setQuery('');
    setSearchParams({}, { replace: true });
    requestAnimationFrame(() => window.scrollTo(0, 0)); // 시트가 닫히며 본문 스크롤이 제자리로 돌아온 뒤
  }, [searchParams]); // eslint-disable-line react-hooks/exhaustive-deps

  // 다음 달 미리 보기: 기록 대신 나갈 예정 고정 지출을 반복일 순서로 보여줘요(같은 필터 적용).
  const isPlanned = isFutureMonth(month);
  const isFixed = category === FIXED;
  const filterLabel = isFixed ? '고정 지출' : category === 'all' ? '' : getCategory(category).label;
  const matchesFilter = (expense) => (category === 'all' || (isFixed ? Boolean(expense.recurringId) : expense.category === category)) && (person === 'all' || expense.person === person);
  // 이번 달에 아직 반복일이 오지 않은 고정 지출도 그 날짜 자리에 흐리게 끼워요(합계에는 넣지 않아요).
  const monthPlanned = allPlanned.filter((expense) => expense.date.startsWith(month));
  const filtered = useMemo(() => (searching
    ? searchMatches.filter(matchesFilter).sort(byNewest)
    : isPlanned
    ? monthPlanned.filter(matchesFilter)
    : [...expenses.filter((expense) => expense.date.startsWith(month)), ...monthPlanned]
      .filter(matchesFilter)
      .sort(byNewest)), [expenses, allPlanned, isPlanned, category, person, month, searching, searchMatches]); // eslint-disable-line react-hooks/exhaustive-deps

  const resetFilters = () => { setCategory('all'); setPerson('all'); };

  const { total, count } = useMemo(() => {
    const counted = isPlanned ? filtered : filtered.filter((expense) => !expense.planned);
    return { total: counted.reduce((sum, expense) => sum + expense.amount, 0), count: counted.length };
  }, [filtered, isPlanned]);
  const hasNextMonth = allPlanned.some((expense) => isFutureMonth(expense.date.slice(0, 7)));
  // 오늘 날짜가 범위에 들어가니 날이 바뀌면 다시 구해요.
  const today = localToday();
  const months = useMemo(() => getMonthOptions(expenses, { withNextMonth: hasNextMonth }), [expenses, hasNextMonth, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const dateRange = useMemo(() => getDataDateRange(expenses), [expenses, today]); // eslint-disable-line react-hooks/exhaustive-deps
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
    const counts = {};
    (searching ? searchMatches : isPlanned ? monthPlanned : expenses.filter((expense) => expense.date.startsWith(month)))
      .filter((expense) => person === 'all' || expense.person === person)
      .forEach((expense) => { totals[expense.category] = (totals[expense.category] || 0) + expense.amount; counts[expense.category] = (counts[expense.category] || 0) + 1; });
    return categories
      .filter((item) => item.id in totals || item.id === category)
      .map((item) => ({ ...item, amount: totals[item.id] || 0, count: counts[item.id] || 0 }));
  }, [expenses, allPlanned, isPlanned, month, person, category, searching, searchMatches]); // eslint-disable-line react-hooks/exhaustive-deps
  // '고정 지출' 칩: 이 달에 자동 기록된 것이나 나갈 예정이 있을 때만. 금액·건수는 다른 칩처럼 이미 나간 것만 세요(다음 달은 예정).
  const fixedChip = useMemo(() => {
    const rows = (searching ? searchMatches : [...(isPlanned ? [] : expenses.filter((expense) => expense.date.startsWith(month))), ...monthPlanned])
      .filter((expense) => expense.recurringId && (person === 'all' || expense.person === person));
    const counted = rows.filter((expense) => isPlanned || !expense.planned);
    return { visible: rows.length > 0 || isFixed, amount: counted.reduce((sum, expense) => sum + expense.amount, 0), count: counted.length };
  }, [expenses, allPlanned, isPlanned, month, person, isFixed, searching, searchMatches]); // eslint-disable-line react-hooks/exhaustive-deps
  const chipTotal = chipRows.reduce((sum, item) => sum + item.amount, 0);
  const chipCount = chipRows.reduce((sum, item) => sum + item.count, 0);
  // 칩 금액은 만 원 단위로 줄여 보여주니, 정확한 금액과 건수는 툴팁으로(DESIGN.md 3.28)
  const chipTip = (amount, rows) => tip(rows > 0 && `${formatCurrency(amount)}원 · ${rows}건`);
  // 칩을 고르면(지출 내역에서 보기로 골라진 채 열릴 때도) 칩 줄이 부드럽게 움직여 고른 칩을 가운데쯤 보여줘요(DESIGN.md 3.16).
  // 줄 끝에서는 더 못 가니 그만큼만. 모션 줄이기면 바로 옮겨요. PC 두 칸은 줄바꿈이라 스크롤할 게 없어요.
  const chipsRef = useRef(null);
  useEffect(() => {
    const box = chipsRef.current;
    const active = box?.querySelector('.category-chip.is-active');
    if (!active || box.scrollWidth <= box.clientWidth) return;
    const left = Math.min(box.scrollWidth - box.clientWidth, Math.max(0, active.offsetLeft - box.clientWidth / 2 + active.offsetWidth / 2));
    box.scrollTo({ left, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [category, chipRows.length, fixedChip.visible]);
  const pickCategory = (id) => setCategory((current) => (current === id ? 'all' : id));

  // 정렬: 오래된순은 날짜와 그날 항목을 뒤집고, 고액순은 묶음 없이 금액 큰 순(이번 달 '나갈 예정'은 아직 안 쓴 돈이라 빼요. '고정 지출'만 볼 때는 남겨요).
  const days = useMemo(() => {
    if (sort === 'amount') {
      return [['', filtered.filter((expense) => isPlanned || isFixed || !expense.planned).sort((a, b) => b.amount - a.amount)]];
    }
    const entries = Object.entries(groupExpensesByDate(filtered));
    return sort === 'oldest' ? entries.reverse().map(([date, rows]) => [date, [...rows].reverse()]) : entries;
  }, [filtered, sort, isPlanned, isFixed]);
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

  const historyRef = useRevealOnScroll([filtered, sort, searching]);
  // 가족 기념일: 달력 하트·목록 머리말 이름(DESIGN.md 3.18)
  const dayAnniversaries = useMemo(() => groupByDate(getOccurrences(anniversaries, addDays(`${month}-01`, -400), addDays(`${month}-01`, 400), { holidays: showHolidays })), [anniversaries, month, showHolidays]);

  // PC 왼쪽 달력: 카테고리·사람 필터를 따른 날짜별 합계와 기록한 사람
  const { dayTotals, dayPeople, dayHighlights } = useMemo(() => getDayTotals(expenses.filter(matchesFilter)), [expenses, category, person]); // eslint-disable-line react-hooks/exhaustive-deps

  const dayRows = (date, planned) => (planned ? allPlanned : expenses).filter((expense) => expense.date === date && matchesFilter(expense));

  // 달력에서 날짜를 고르면 오른쪽 목록을 그날(없으면 그 전 가장 가까운 날)로 옮겨요.
  // 12/23 사용자: 달력 날짜를 두 번 누르면 그날로 정해진 지출 기록 창(기록할 수 있는 날만)
  const addExpenseOn = (date) => { if (canAddOn(date)) onAddExpense(date); };
  const selectDate = (date) => {
    if (date && !date.startsWith(month)) setMonth(date.slice(0, 7));
    if (sort === 'amount') setSort('latest'); // 날짜로 옮기려면 날짜 묶음이 있어야 해요
    setSelectedDate(date);
  };
  // 정렬만 바꿀 때는 옮기지 않으려고 sort는 deps에 넣지 않아요.
  useEffect(() => {
    if (!selectedDate || !historyRef.current) return undefined;
    const nodes = [...historyRef.current.querySelectorAll('.history-day[data-date]')];
    const ordered = sort === 'oldest' ? nodes.reverse() : nodes;
    const target = ordered.find((node) => node.dataset.date <= selectedDate) || ordered[ordered.length - 1];
    if (!target) return undefined;
    target.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' });
    if (target.dataset.date !== selectedDate) return undefined; // 기록이 없는 날이면 가까운 날로 옮기기만 해요
    // 멀리 스크롤하는 동안 끝나 버리지 않게, 그날 머리말이 화면에 들어올 때 비춰요.
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      flashHighlight(target);
    });
    observer.observe(target.querySelector('.history-date'));
    return () => observer.disconnect();
  }, [selectedDate, month]); // eslint-disable-line react-hooks/exhaustive-deps

  const isTouch = useMediaQuery(TOUCH_DEVICE);
  const myName = me?.nickname || '나';
  const partnerName = partner?.nickname || '상대방';

  // PDF(DESIGN.md 3.29): 지금 보고 있는 목록을 고른 조건·정렬 그대로 담아요.
  const getPdfList = () => {
    const conditions = [
      filterLabel,
      person !== 'all' && `${person === 'me' ? myName : partnerName} 기록`,
      sort !== 'latest' && SORT_OPTIONS.find((option) => option.value === sort).label,
    ].filter(Boolean).join(' · ');
    const scope = searching ? `'${deferredQuery}' 찾기` : formatMonth(month);
    const hasPlanned = !isPlanned && days.some(([, rows]) => rows.some((expense) => expense.planned));
    return {
      list: {
        days,
        count: `${formatCurrency(count)}건`,
        total: formatWon(total),
        title: `${household?.name || '우리집'} ${isPlanned ? '나갈 예정' : '지출 내역'} · ${scope}`,
        conditions,
        note: isPlanned ? '지난 금액 기준이라 달라질 수 있어요.' : hasPlanned ? '흐린 글자는 아직 나가지 않은 고정 지출이라 합계에 들어가지 않아요.' : '',
        flat: sort === 'amount',
        newestFirst: sort === 'latest',
        wideDate: searching,
      },
      summary: `${formatCurrency(count)}건 · ${formatWon(total)}`,
      // 파일 이름은 영문(3.22와 같은 이유): print_inko_202612_032_items.pdf. 건수는 합계에 적힌 건수
      fileName: `print_inko_${(searching ? `search_${today}` : month).replaceAll('-', '')}_${String(count).padStart(3, '0')}_items.pdf`,
    };
  };

  return (
    <AppShell household={household} me={me} partner={partner} onAddExpense={addExpense}>
      <div className="dashboard inner-page expenses-page is-split">
        {/* PC(넓은 화면)에서만 두 칸: 왼쪽(스크롤해도 붙어 있음) 월 이동·요약·필터·달력, 오른쪽 날짜별 목록 */}
        <div className="split-main">
        <header className="page-header">
          <h1>지출 내역</h1>
          <div className="page-header-end">
            {/* 검색 칸이 열려 있으면 돋보기는 자리만 남겨요(검색 칸을 열어도 월 이동이 움직이지 않게). */}
            <button ref={searchToggleRef} type="button" className={`search-toggle${searchOpen ? ' is-hidden' : ''}`} {...tip('메모 검색')} aria-label="메모로 찾기" aria-hidden={searchOpen || undefined} tabIndex={searchOpen ? -1 : undefined} onClick={openSearch}>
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
            <button type="button" className="sheet-close search-close" onClick={closeSearch} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
        )}

        {!searching && (
        <div className="expense-summary">
          <div><span>{filterLabel || (person === 'all' ? '전체' : '건수')}</span><b>{count}<small>건</small></b></div>
          <div><span>{isPlanned ? '나갈 예정' : '지출 합계'}</span><b>{formatCurrency(total)}<small>원</small></b></div>
          <button className="button-primary compact-button" onClick={addExpense}><Icon name="plus" size={17} /> 지출 추가하기</button>
        </div>
        )}

        <section className="category-chips" aria-label="카테고리" ref={chipsRef}>
          <button type="button" className={`category-chip${category === 'all' ? ' is-active' : ''}`} aria-pressed={category === 'all'} {...chipTip(chipTotal, chipCount)} onClick={() => setCategory('all')}>
            모두 보기{chipTotal > 0 && <small>{formatWonApprox(chipTotal)}</small>}
          </button>
          {fixedChip.visible && (
            <button type="button" className={`category-chip${isFixed ? ' is-active' : ''}`} aria-pressed={isFixed} {...chipTip(fixedChip.amount, fixedChip.count)} onClick={() => pickCategory(FIXED)}>
              <Icon name="repeat" size={14} strokeWidth={2} />고정 지출{fixedChip.amount > 0 && <small>{formatWonApprox(fixedChip.amount)}</small>}
            </button>
          )}
          {chipRows.map((item) => (
            <button key={item.id} type="button" className={`category-chip${category === item.id ? ' is-active' : ''}`} aria-pressed={category === item.id} {...chipTip(item.amount, item.count)} style={{ '--category-color': item.color }} onClick={() => pickCategory(item.id)}>
              <i aria-hidden="true" />{item.label}{item.amount > 0 && <small>{formatWonApprox(item.amount)}</small>}
            </button>
          ))}
        </section>

        <section className="filter-panel" aria-label="지출 필터">
          <select aria-label="기록한 사람" value={person} onChange={(event) => setPerson(event.target.value)}>
            <option value="all">모두 보기</option>
            <option value="me">{myName}</option>
            <option value="partner">{partnerName}</option>
          </select>
          {(category !== 'all' || person !== 'all') && <ResetButton onClick={resetFilters} />}
        </section>

        {!searching && (
        <section className="calendar-section expenses-calendar" aria-label="달력">
          <MonthCalendar alwaysExpanded month={month} months={months} dateRange={dateRange} onMonthChange={changeMonth} dayTotals={dayTotals} dayPeople={dayPeople} dayHighlights={dayHighlights} plannedTotals={plannedTotals} dayAnniversaries={dayAnniversaries} dayRows={dayRows} selectedDate={selectedDate} onSelect={selectDate} onDoubleSelect={addExpenseOn} />
        </section>
        )}
        </div>

        <div className="split-side">
        <section ref={historyRef} className="expense-history" aria-label="날짜별 지출 목록">
          <h2 className="sr-only">지출 목록</h2>
          {hasRows && (
            <div className={`history-toolbar${searching ? ' is-search' : ''}`}>
              {searching ? (
                <p className="search-summary" aria-live="polite"><b>{deferredQuery}</b> · {count}건 · {formatCurrency(total)}원</p>
              ) : isPlanned ? <p className="planned-note">지난 금액 기준이라 달라질 수 있어요</p> : null}
              <div className="history-tools">
                <ListPdfButton getList={getPdfList} onNotify={onNotify} />
                <SortTabs options={SORT_OPTIONS} value={sort} onChange={setSort} label="지출 목록 정렬" />
              </div>
            </div>
          )}
          {hasRows && monthGroups.length > 0 ? monthGroups.map(([key, monthDays, monthTotal, monthCount]) => (
            <Fragment key={key}>
              <div className="search-month" data-reveal>
                <h3>{formatShortMonth(key)}</h3>
                <small>{monthCount}건 · {formatCurrency(monthTotal)}원</small>
              </div>
              <ExpenseDayList highlightId={highlightId} days={monthDays} dayNotes={dayAnniversaries} onEditExpense={onEditExpense} onDeleteExpense={onDeleteExpense} onStopRecurring={onStopRecurring} onOpenCategory={openCategorySheet} onNotify={onNotify} />
            </Fragment>
          )) : hasRows ? (
            <ExpenseDayList highlightId={highlightId} days={days} dayNotes={dayAnniversaries} selectedDate={selectedDate} flat={sort === 'amount'} showGaps={!isPlanned} onEditExpense={onEditExpense} onDeleteExpense={onDeleteExpense} onStopRecurring={onStopRecurring} onOpenCategory={isPlanned ? undefined : openCategorySheet} onNotify={onNotify} />
          ) : (
            <div className="empty-state">
              {searching ? (
                <>
                  <h2>&apos;{deferredQuery}&apos; 기록이 없어요</h2>
                  <p>{category === 'all' && person === 'all' ? '다른 말로 찾아보세요.' : '카테고리나 기록한 사람을 바꿔 보세요.'}</p>
                  {(category !== 'all' || person !== 'all') && <button className="button-secondary" onClick={resetFilters}>모두 보기</button>}
                </>
              ) : category === 'all' && person === 'all' ? (
                <>
                  <h2>{isPlanned ? '나갈 예정인 고정 지출이 없어요' : `${Number(month.slice(5))}월 기록이 아직 없어요`}</h2>
                  {!isPlanned && <p>쓴 돈을 바로 적어 두면 둘이 함께 볼 수 있어요.</p>}
                  {!isPlanned && <button className="button-secondary" onClick={addExpense}>지출 추가하기</button>}
                </>
              ) : (
                <>
                  <h2>조건에 맞는 지출이 없어요</h2>
                  <p>카테고리나 기록한 사람을 바꿔 보세요.</p>
                  <button className="button-secondary" onClick={resetFilters}>모두 보기</button>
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
          {isTouch && <span>지출을 꾹 눌렀다 떼면 한 줄로 복사돼요.</span>}
        </footer>
        </div>
      </div>
      {openCategory && <CategorySheet categoryId={openCategory.id} month={openCategory.month} expenses={expenses} onClose={() => setOpenCategory(null)} />}
      <button className="add-expense" aria-label="지출 추가하기" onClick={addExpense}><Icon name="plus" size={22} /><span>지출 추가하기</span></button>
    </AppShell>
  );
};

export default Expenses;
