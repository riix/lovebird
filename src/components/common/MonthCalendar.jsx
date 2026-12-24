import { useLayoutEffect, useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import { animateSpring, createVelocityTracker, prefersReducedMotion, project, rubberband, SPRING } from '../../utils/motion.js';
import { getCategory } from '../../constants/categories.js';
import { formatCurrency } from '../../utils/currency.js';
import { tip } from '../../utils/tooltip.js';
import { lastDayOf, localToday, WEEKDAYS } from '../../utils/month.js';

// 접힘(가로로 흐르는 날짜 줄)이 기본이고, 펼쳐 둔 경우만 기기에 저장해요.
const EXPANDED_KEY = 'inko.calendarExpanded';
const DRAG_START_PX = 10; // 이만큼 움직여야 가로·세로 방향을 정해요
const COMMIT_RATIO = 0.3; // 놓을 때 내다본 위치가 폭의 30%를 넘으면 넘겨요
const ENTER_PX = 48; // 화살표·휠로 넘길 때 새 달이 들어오기 시작하는 거리
const WHEEL_LOCK_MS = 450;
const DOUBLE_TAP_MS = 350; // 같은 날짜를 이 안에 두 번 누르면 '두 번 누르기'(12/23 사용자: 그날 지출 기록 창)
let lastTap = { date: null, time: 0 };
const DAY_MS = 86400000;

const pad = (value) => String(value).padStart(2, '0');
const toUtc = (date) => Date.parse(`${date}T00:00:00Z`);
const fromUtc = (time) => new Date(time).toISOString().slice(0, 10);
const weekdayOf = (date) => new Date(toUtc(date)).getUTCDay();

// 날짜 아래 합계는 그대로 쓰고(93,367), 칸을 넘는 100만 원 이상만 "123만"처럼 줄여요.
// 칸이 좁아요: 100만 원 미만은 그대로, 1억 미만은 'N만', 1억 이상은 '1.2억'.
const formatDayAmount = (amount) => {
  if (amount < 1000000) return formatCurrency(amount);
  if (amount < 100000000) return `${Math.round(amount / 10000)}만`;
  return `${(Math.round(amount / 10000000) / 10).toString()}억`;
};

const readCollapsed = () => {
  try { return window.localStorage.getItem(EXPANDED_KEY) !== '1'; } catch { return true; }
};

// 날짜 툴팁(PC, DESIGN.md 3.28): 기념일 이름, 그날 쓴 곳을 큰 금액부터 3건, 나머지는 '외 2건'. 기록이 없으면 나갈 예정 고정 지출.
const TIP_ROWS = 3;
const DayTip = ({ marked = [], rows, planned, expected }) => (
  <>
    {marked.map((item) => <p key={item.name}>{item.name}</p>)}
    {expected > 0 && <p>예상 {formatCurrency(expected)}원</p>}
    {planned && <p>나갈 예정</p>}
    {rows.slice(0, TIP_ROWS).map((expense) => (
      <p className="tooltip-row" key={expense.id}><span>{expense.merchant || getCategory(expense.category).label}</span><b>{formatCurrency(expense.amount)}원</b></p>
    ))}
    {rows.length > TIP_ROWS && <p>외 {rows.length - TIP_ROWS}건</p>}
  </>
);

// 형광펜(dayHighlights): 형광펜을 켠 지출이 있는 날은 합계에 형광 그린 형광펜을 칠해요.
// anniversaryOnly: 기념일 시트의 달력. plannedTotals는 기념일 예상 금액이고, 기념일이 있는 날만 누를 수 있어요.
// 날짜 한 칸: (접힘이면 요일) · 숫자 · 기록한 사람 점(나 초록·상대방 분홍) · 그날 합계
// 다음 달 미리 보기: 기록이 없는 날에 나갈 예정 고정 지출 합계(plannedTotals)를 흐리게 보여줘요. 고를 수는 없어요.
// 어제·오늘·내일 3일은 옅은 배경(is-near-today)으로 이어 칠하고, 묶음의 양 끝만 둥글게 해요.
// 가족 기념일(dayAnniversaries): 날짜 원 오른쪽 위에 작은 보라 점, 매년 챙기는 날만 있는 날은 빨간 점. 읽기 이름에 기념일을 붙여요.
const DayCell = ({ date, today, selectedDate, dayTotals, dayPeople, dayHighlights, plannedTotals, dayAnniversaries, dayRows, anniversaryOnly, onSelect, onDoubleSelect, showWeekday, outside, tabStop }) => {
  const amount = dayTotals[date] || 0;
  const planned = amount ? 0 : plannedTotals[date] || 0;
  const people = dayPeople[date] || {};
  const day = Number(date.slice(8));
  const weekday = weekdayOf(date);
  const classes = ['calendar-day'];
  if (weekday === 0) classes.push('is-sunday');
  if (weekday === 6) classes.push('is-saturday');
  if (date === today) classes.push('is-today');
  if (date === selectedDate) classes.push('is-selected');
  if (date > today) classes.push('is-future');
  if (amount) classes.push('has-amount');
  const fromToday = (toUtc(date) - toUtc(today)) / DAY_MS;
  if (Math.abs(fromToday) <= 1) {
    classes.push('is-near-today');
    if (fromToday === -1 || day === 1) classes.push('is-near-start');
    if (fromToday === 1 || date === lastDayOf(date.slice(0, 7))) classes.push('is-near-end');
  }
  if (outside) classes.push('is-outside');
  if (planned) classes.push('is-planned');
  const highlighted = Boolean(amount && dayHighlights[date]);
  const marked = dayAnniversaries[date];
  if (marked) classes.push('has-anniversary');
  if (marked?.every((item) => item.holiday)) classes.push('is-holiday');
  const who = [people.me && '나', people.partner && '상대방'].filter(Boolean).join('·');
  const hasTip = Boolean(amount || planned || marked);
  const showTip = () => <DayTip marked={marked} expected={anniversaryOnly ? planned : 0} planned={!anniversaryOnly && !amount && planned > 0} rows={(amount || planned) && dayRows ? [...dayRows(date, !amount)].sort((a, b) => b.amount - a.amount) : []} />;
  const summary = anniversaryOnly
    ? (marked ? planned > 0 && `예상 ${formatCurrency(planned)}원` : '기념일 없음')
    : amount ? `${formatCurrency(amount)}원${who ? ` (${who})` : ''}` : planned ? `고정 지출 ${formatCurrency(planned)}원 예정` : '지출 없음';
  return (
    <button
      type="button"
      role="gridcell"
      className={classes.join(' ')}
      data-date={date}
      // 고를 수 없는 날도 알려 줄 것(기념일·나갈 예정)이 있으면 툴팁은 볼 수 있게 aria-disabled로만 막아요.
      disabled={anniversaryOnly ? !marked : outside && !hasTip}
      aria-disabled={outside || undefined}
      {...(hasTip ? tip(showTip) : null)}
      aria-selected={date === selectedDate}
      tabIndex={tabStop ? 0 : -1}
      aria-label={`${Number(date.slice(5, 7))}월 ${day}일 ${WEEKDAYS[weekday]}요일${date === today ? ' 오늘' : ''}${summary ? `, ${summary}` : ''}${highlighted ? ', 형광펜' : ''}${marked ? `, ${marked.map((item) => item.name).join(', ')}` : ''}`}
      onClick={() => {
        if (outside) return;
        const now = Date.now();
        const double = onDoubleSelect && lastTap.date === date && now - lastTap.time < DOUBLE_TAP_MS;
        lastTap = double ? { date: null, time: 0 } : { date, time: now };
        // 두 번 누르기: 첫 번째에서 고른 날을 그대로 두고(두 번째 누름으로 풀리지 않게) 기록 창을 열어요.
        if (double) { onSelect(date); onDoubleSelect(date); return; }
        onSelect(date === selectedDate ? null : date);
      }}
    >
      {showWeekday && <span className="calendar-weekday">{WEEKDAYS[weekday]}</span>}
      <span className="calendar-date">{day}{marked && <i className="calendar-anniversary" aria-hidden="true" />}</span>
      <span className="calendar-people" aria-hidden="true">{people.me && <i className="is-me" />}{people.partner && <i className="is-partner" />}</span>
      <span className={`calendar-amount${highlighted ? ' is-highlighted' : ''}`}>{amount > 0 ? formatDayAmount(amount) : planned > 0 ? formatDayAmount(planned) : ''}</span>
    </button>
  );
};

// 접힌 달력: 고른 달의 1일~말일만 한 줄로 이어져 가로로 흘러가요(하루 단위로 멈춤).
// 앞뒤 달로는 넘어가지 않고 1일·말일에서 멈춰요. 달은 위쪽 '< 12월 >'로만 바꿔요.
// 처음엔 고른 날 > 오늘 > 1일이 있는 주의 일요일부터 보여요(1일·말일 끝을 넘지 않게).
const DayStrip = ({ month, selectedDate, onSelect, cellProps, isOutside, tabDate, moveProps }) => {
  const scroller = useRef(null);
  const drag = useRef(null);
  const lastDrag = useRef(0);
  const { today } = cellProps;
  const first = toUtc(`${month}-01`);
  const last = toUtc(lastDayOf(month));
  const days = [];
  for (let time = first; time <= last; time += DAY_MS) days.push(fromUtc(time));

  const cellWidth = () => (scroller.current ? scroller.current.clientWidth / 7 : 1);

  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const focus = selectedDate?.startsWith(month) ? selectedDate : today.startsWith(month) ? today : `${month}-01`;
    const index = (toUtc(focus) - first) / DAY_MS - weekdayOf(focus);
    node.scrollLeft = Math.min(Math.max(0, index), days.length - 7) * cellWidth();
  }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  // 데스크톱: 마우스로 끌어서 넘기기(끄는 동안은 스냅을 끄고, 놓으면 가까운 날짜에 멈춰요)
  const onPointerDown = (event) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag.current = { x: event.clientX, left: scroller.current.scrollLeft, moved: false };
  };
  const onPointerMove = (event) => {
    const start = drag.current;
    if (!start) return;
    const dx = event.clientX - start.x;
    if (!start.moved && Math.abs(dx) > 5) { start.moved = true; scroller.current.classList.add('is-dragging'); }
    if (start.moved) scroller.current.scrollLeft = start.left - dx;
  };
  const endDrag = () => {
    const start = drag.current;
    drag.current = null;
    if (!start?.moved) return;
    lastDrag.current = Date.now();
    const node = scroller.current;
    node.classList.remove('is-dragging');
    node.scrollTo({ left: Math.round(node.scrollLeft / cellWidth()) * cellWidth(), behavior: 'smooth' });
  };

  const select = (date) => {
    if (Date.now() - lastDrag.current < 250) return;
    onSelect(date);
  };

  return (
    <div
      className="calendar-strip"
      ref={scroller}
      role="grid"
      aria-label="날짜별 지출, 좌우로 넘겨 보기"
      {...moveProps}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
    >
      <div className="calendar-strip-row" role="row">
        {days.map((date) => (
          <DayCell
            key={date}
            {...cellProps}
            date={date}
            showWeekday
            outside={isOutside(date)}
            tabStop={date === tabDate}
            selectedDate={selectedDate}
            onSelect={select}
          />
        ))}
      </div>
    </div>
  );
};

// 숫자만 있는 달력: 날짜 아래 기록한 사람 점과 그날 합계. 오늘은 검정 원, 고른 날은 초록 원,
// 지나지 않은 날·지출 없는 날은 흐리게, 어제·오늘·내일은 옅은 배경.
// 기본은 접힘(고른 달 1일~말일이 가로로 흐르는 날짜 줄), 화살표로 펼치면 한 달 칸이고 좌우로 넘기면 앞뒤 달로 가요.
// alwaysExpanded: 늘 펼친 한 달 칸으로만 보여요(접기 버튼 없음, PC 지출 내역 왼쪽).
// anniversaryOnly: 지출 없이 기념일만 보여요(기념일 시트). 기념일이 있는 날만 누를 수 있어요.
// dayRows(date, planned): 날짜 툴팁에 쓸 그날 지출(planned면 나갈 예정 고정 지출).
// months: 갈 수 있는 달(최신순, 고정 지출이 있으면 다음 달 포함). plannedTotals: 다음 달 반복일별 예정 합계. dateRange: 고를 수 있는 날({ min, max }), 밖의 날은 흐리게 막아요. dayTotals·dayPeople: 날짜별 합계와 기록한 사람({ me, partner }). dayHighlights: 형광펜을 칠할 날({ date: true }).
const MonthCalendar = ({ month, months = [], dateRange, onMonthChange, dayTotals, dayPeople = {}, dayHighlights = {}, plannedTotals = {}, dayAnniversaries = {}, dayRows, selectedDate, onSelect, onDoubleSelect, alwaysExpanded = false, anniversaryOnly = false }) => {
  const [storedCollapsed, setCollapsed] = useState(readCollapsed);
  const collapsed = alwaysExpanded ? false : storedCollapsed;
  const [slide, setSlide] = useState(null); // { month, from, velocity }: 넘겨 들어온 달이 들어오기 시작할 위치와 속도
  const drag = useRef(null);
  const lastSwipe = useRef(0);
  const wheelLock = useRef(0);
  const weeksRef = useRef(null);
  const offset = useRef(0);
  const stopSpring = useRef(null);
  const tracker = useRef(createVelocityTracker());
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5)) - 1;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const today = localToday();
  const cellProps = { today, dayTotals, dayPeople, dayHighlights, plannedTotals, dayAnniversaries, dayRows, anniversaryOnly, onDoubleSelect };
  const isOutside = (date) => (dateRange ? date < dateRange.min || date > dateRange.max : !months.includes(date.slice(0, 7)) && !date.startsWith(month));

  // 키보드(DESIGN.md 3.32): Tab은 달력에 한 번만 멈추고(보던 날 > 고른 날 > 오늘 > 첫날), 날짜 사이는 방향키로 옮겨요.
  const [focusDate, setFocusDate] = useState(null);
  const monthDays = Array.from({ length: lastDay }, (_, index) => `${month}-${pad(index + 1)}`);
  const canFocus = (date) => (anniversaryOnly ? false : !isOutside(date)) || Boolean(dayTotals[date] || plannedTotals[date] || dayAnniversaries[date]); // DayCell의 disabled와 반대
  const tabDate = [focusDate, selectedDate, today].find((date) => date?.startsWith(month) && canFocus(date))
    || monthDays.find((date) => !isOutside(date) && canFocus(date)) || monthDays.find(canFocus);
  const moveProps = {
    onFocus: (event) => { if (event.target.dataset.date) setFocusDate(event.target.dataset.date); },
    onKeyDown: (event) => {
      const from = monthDays.indexOf(event.target.dataset.date);
      if (from < 0 || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return; // Shift+방향키는 카드 순서 바꾸기(3.27)
      const week = collapsed ? 0 : 7;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -week, ArrowDown: week, Home: 1, End: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      let to = event.key === 'Home' ? 0 : event.key === 'End' ? lastDay - 1 : from + step;
      while (monthDays[to] && !canFocus(monthDays[to])) to += step;
      if (monthDays[to]) event.currentTarget.querySelector(`[data-date="${monthDays[to]}"]`)?.focus();
    },
  };

  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: lastDay }, (_, index) => `${month}-${pad(index + 1)}`),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));

  const monthIndexInList = months.indexOf(month);
  const prevMonth = monthIndexInList === -1 ? undefined : months[monthIndexInList + 1];
  const nextMonth = monthIndexInList > 0 ? months[monthIndexInList - 1] : undefined;

  // 펼친 달력 넘기기(DESIGN.md 3.5): 끄는 동안 손가락을 1:1로 따라오고, 움직이는 동안은 조금 흐려져요.
  const width = () => weeksRef.current?.offsetWidth || 320;
  const paint = (value) => {
    offset.current = value;
    const node = weeksRef.current;
    if (!node) return;
    node.style.transform = value ? `translate3d(${value}px, 0, 0)` : '';
    node.style.opacity = value ? String(1 - 0.5 * Math.min(1, Math.abs(value) / width())) : '';
  };
  const springTo = (to, spring, velocity = 0) => {
    stopSpring.current?.();
    stopSpring.current = animateSpring({ from: offset.current, to, velocity, ...spring, onUpdate: paint, onComplete: () => { stopSpring.current = null; } });
  };

  // 새 달은 넘긴 쪽에서(다음: 오른쪽, 이전: 왼쪽) 손가락 속도를 이어받아 들어와요. 모션 줄이기면 페이드만.
  useLayoutEffect(() => {
    stopSpring.current?.();
    offset.current = 0;
    if (slide?.month !== month || !weeksRef.current) return undefined;
    if (prefersReducedMotion()) {
      const node = weeksRef.current;
      node.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      return undefined;
    }
    paint(slide.from);
    springTo(0, SPRING.default, slide.velocity);
    return () => stopSpring.current?.();
  }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  const go = (direction, from = direction === 'next' ? ENTER_PX : -ENTER_PX, velocity = 0) => {
    const target = direction === 'next' ? nextMonth : prevMonth;
    if (!target || !onMonthChange) return false;
    setSlide({ month: target, from, velocity });
    onMonthChange(target);
    return true;
  };

  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY, active: false };
  };
  const onPointerMove = (event) => {
    const current = drag.current;
    if (!current) return;
    if (!current.active) {
      const dx = event.clientX - current.x;
      const dy = event.clientY - current.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < DRAG_START_PX) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) { drag.current = null; return; } // 세로면 페이지 스크롤에 양보
      // 들어오던 달을 잡으면 지금 보이는 위치에서 이어서 따라와요.
      stopSpring.current?.();
      stopSpring.current = null;
      Object.assign(current, { active: true, x: event.clientX, base: offset.current });
      tracker.current.reset();
      event.currentTarget.setPointerCapture?.(event.pointerId);
    }
    tracker.current.add(event.clientX);
    const raw = current.base + (event.clientX - current.x);
    // 더 갈 달이 없는 쪽으로는 고무줄처럼 버텨요.
    const blocked = (raw < 0 && !nextMonth) || (raw > 0 && !prevMonth);
    paint(blocked ? rubberband(raw, width()) : raw);
  };
  const onPointerUp = () => {
    const current = drag.current;
    drag.current = null;
    if (!current?.active) return;
    lastSwipe.current = Date.now();
    const velocity = tracker.current.velocity();
    const projected = offset.current + project(velocity, 0.99);
    if (Math.abs(projected) > width() * COMMIT_RATIO) {
      const direction = projected < 0 ? 'next' : 'prev';
      const from = offset.current + (direction === 'next' ? width() : -width());
      if (go(direction, from, velocity)) return;
    }
    springTo(0, SPRING.settle, velocity);
  };
  // 끌어서 넘긴 직후의 클릭은 날짜 선택으로 치지 않아요.
  const onClickCapture = (event) => {
    if (Date.now() - lastSwipe.current < 300) { event.stopPropagation(); event.preventDefault(); }
  };
  const onWheel = (event) => {
    if (Math.abs(event.deltaX) < 30 || Math.abs(event.deltaX) < Math.abs(event.deltaY) * 1.5) return;
    if (Date.now() - wheelLock.current < WHEEL_LOCK_MS) return;
    wheelLock.current = Date.now();
    go(event.deltaX > 0 ? 'next' : 'prev');
  };

  const toggle = () => {
    setCollapsed((value) => {
      try { window.localStorage.setItem(EXPANDED_KEY, value ? '1' : '0'); } catch { /* 저장 못 해도 접기는 동작 */ }
      return !value;
    });
    setSlide(null);
  };

  return (
    <div className={`month-calendar${collapsed ? ' is-collapsed' : ''}`}>
      {collapsed ? (
        <DayStrip key={month} month={month} selectedDate={selectedDate} onSelect={onSelect} cellProps={cellProps} isOutside={isOutside} tabDate={tabDate} moveProps={moveProps} />
      ) : (
        <div
          className="calendar-grid"
          role="grid"
          aria-label={`${monthIndex + 1}월 날짜별 ${anniversaryOnly ? '기념일' : '지출'}`}
          {...moveProps}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onClickCapture={onClickCapture}
          onWheel={onWheel}
        >
          <div className="calendar-weekdays" role="row">
            {WEEKDAYS.map((label) => <span key={label} role="columnheader">{label}</span>)}
          </div>
          <div className="calendar-weeks" key={month} ref={weeksRef}>
            {weeks.map((week) => (
              <div className="calendar-week" role="row" key={week.find(Boolean)}>
                {week.map((date, index) => (date
                  ? <DayCell key={date} {...cellProps} date={date} outside={isOutside(date)} tabStop={date === tabDate} selectedDate={selectedDate} onSelect={onSelect} />
                  : <span className="calendar-day is-blank" role="gridcell" key={`blank-${index}`} />))}
              </div>
            ))}
          </div>
        </div>
      )}
      {!alwaysExpanded && <button type="button" className="calendar-toggle" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? '달력 펼치기' : '달력 접기'}>
        <Icon name={collapsed ? 'chevronDown' : 'chevronUp'} size={26} strokeWidth={2.4} />
      </button>}
    </div>
  );
};

export default MonthCalendar;
