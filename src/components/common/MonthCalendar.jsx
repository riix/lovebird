import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import { formatCurrency } from '../../utils/currency.js';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
// 접힘(가로로 흐르는 날짜 줄)이 기본이고, 펼쳐 둔 경우만 기기에 저장해요.
const EXPANDED_KEY = 'inko.calendarExpanded';
const SWIPE_PX = 40;
const WHEEL_LOCK_MS = 450;
const DAY_MS = 86400000;

const pad = (value) => String(value).padStart(2, '0');
const toLocalDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const toUtc = (date) => Date.parse(`${date}T00:00:00Z`);
const fromUtc = (time) => new Date(time).toISOString().slice(0, 10);
const weekdayOf = (date) => new Date(toUtc(date)).getUTCDay();
const lastDateOf = (month) => fromUtc(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0));

// 날짜 아래 합계는 그대로 쓰고(93,367), 칸을 넘는 100만 원 이상만 "123만"처럼 줄여요.
export const formatDayAmount = (amount) => (amount < 1000000 ? formatCurrency(amount) : `${Math.round(amount / 10000)}만`);

const readCollapsed = () => {
  try { return window.localStorage.getItem(EXPANDED_KEY) !== '1'; } catch { return true; }
};

// 날짜 한 칸: (접힘이면 요일) · 숫자 · 기록한 사람 점(나 초록·상대방 분홍) · 그날 합계
// 다음 달 미리 보기: 기록이 없는 날에 나갈 예정 고정 지출 합계(plannedTotals)를 흐리게 보여줘요. 고를 수는 없어요.
const DayCell = ({ date, today, thisWeek, selectedDate, dayTotals, dayPeople, plannedTotals, onSelect, showWeekday, outside }) => {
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
  if (thisWeek) classes.push('is-this-week');
  if (outside) classes.push('is-outside');
  if (planned) classes.push('is-planned');
  const who = [people.me && '나', people.partner && '상대방'].filter(Boolean).join('·');
  return (
    <button
      type="button"
      role="gridcell"
      className={classes.join(' ')}
      data-date={date}
      disabled={outside}
      aria-pressed={date === selectedDate}
      aria-label={`${Number(date.slice(5, 7))}월 ${day}일 ${WEEKDAYS[weekday]}요일${date === today ? ' 오늘' : ''}, ${amount ? `${formatCurrency(amount)}원${who ? ` (${who})` : ''}` : planned ? `고정 지출 ${formatCurrency(planned)}원 예정` : '지출 없음'}`}
      onClick={() => onSelect(date === selectedDate ? null : date)}
    >
      {showWeekday && <span className="calendar-weekday">{WEEKDAYS[weekday]}</span>}
      <span className="calendar-date">{day}</span>
      <span className="calendar-people" aria-hidden="true">{people.me && <i className="is-me" />}{people.partner && <i className="is-partner" />}</span>
      <span className="calendar-amount">{amount > 0 ? formatDayAmount(amount) : planned > 0 ? formatDayAmount(planned) : ''}</span>
    </button>
  );
};

// 접힌 달력: 갈 수 있는 모든 달의 날짜가 한 줄로 이어져 가로로 흘러가요(하루 단위로 멈춤).
// 화면 가운데 날짜의 달이 바뀌면 그 달로 따라가요. 처음엔 고른 날 > 오늘 > 1일이 있는 주의 일요일부터 보여요.
const DayStrip = ({ month, months, onMonthChange, selectedDate, onSelect, cellProps, isOutside }) => {
  const scroller = useRef(null);
  const fromStrip = useRef(null); // 줄을 넘기다 바뀐 달이면 다시 맞춰 스크롤하지 않아요.
  const drag = useRef(null);
  const lastDrag = useRef(0);
  const ignoreScrollUntil = useRef(0); // 달을 바꿔 코드로 옮긴 스크롤은 '가운데 날짜 따라가기'로 치지 않아요.
  const { today } = cellProps;
  const oldest = months[months.length - 1] || month;
  const newest = months[0] || month;
  const startTime = toUtc(`${oldest < month ? oldest : month}-01`);
  const first = startTime - weekdayOf(fromUtc(startTime)) * DAY_MS;
  const endDate = lastDateOf(newest > month ? newest : month);
  const last = toUtc(endDate) + (6 - weekdayOf(endDate)) * DAY_MS;
  const days = [];
  for (let time = first; time <= last; time += DAY_MS) days.push(fromUtc(time));
  const todayTime = toUtc(today);
  const weekStart = todayTime - weekdayOf(today) * DAY_MS;

  const cellWidth = () => (scroller.current ? scroller.current.clientWidth / 7 : 1);

  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    if (fromStrip.current === month) { fromStrip.current = null; return; }
    const focus = selectedDate?.startsWith(month) ? selectedDate : today.startsWith(month) ? today : `${month}-01`;
    const index = (toUtc(focus) - first) / DAY_MS - weekdayOf(focus);
    ignoreScrollUntil.current = Date.now() + 300;
    node.scrollLeft = Math.max(0, index) * cellWidth();
  }, [month]); // eslint-disable-line react-hooks/exhaustive-deps

  // 멈추면 가운데(넷째 칸) 날짜의 달로 따라가요.
  useEffect(() => {
    const node = scroller.current;
    if (!node) return undefined;
    let timer;
    const settle = () => {
      const index = Math.round(node.scrollLeft / cellWidth()) + 3;
      const target = days[Math.min(index, days.length - 1)]?.slice(0, 7);
      if (target && target !== month && months.includes(target)) {
        fromStrip.current = target;
        onMonthChange(target);
      }
    };
    const onScroll = () => {
      window.clearTimeout(timer);
      if (Date.now() < ignoreScrollUntil.current) return;
      timer = window.setTimeout(settle, 140);
    };
    node.addEventListener('scroll', onScroll, { passive: true });
    return () => { node.removeEventListener('scroll', onScroll); window.clearTimeout(timer); };
  });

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
    if (date && !date.startsWith(month)) fromStrip.current = date.slice(0, 7);
    onSelect(date);
  };

  return (
    <div
      className="calendar-strip"
      ref={scroller}
      role="grid"
      aria-label="날짜별 지출, 좌우로 넘겨 보기"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerLeave={endDrag}
    >
      <div className="calendar-strip-row" role="row">
        {days.map((date) => {
          const time = toUtc(date);
          return (
            <DayCell
              key={date}
              {...cellProps}
              date={date}
              showWeekday
              outside={isOutside(date)}
              thisWeek={time >= weekStart && time < weekStart + 7 * DAY_MS}
              selectedDate={selectedDate}
              onSelect={select}
            />
          );
        })}
      </div>
    </div>
  );
};

// 숫자만 있는 달력: 날짜 아래 기록한 사람 점과 그날 합계. 오늘은 검정 원, 고른 날은 초록 원,
// 지나지 않은 날·지출 없는 날은 흐리게, 이번 주는 옅은 줄.
// 기본은 접힘(가로로 흐르는 날짜 줄), 화살표로 펼치면 한 달 칸이고 좌우로 넘기면 앞뒤 달로 가요.
// alwaysExpanded: 늘 펼친 한 달 칸으로만 보여요(접기 버튼 없음, PC 지출 내역 왼쪽).
// months: 갈 수 있는 달(최신순, 고정 지출이 있으면 다음 달 포함). plannedTotals: 다음 달 반복일별 예정 합계. dateRange: 고를 수 있는 날({ min, max }), 밖의 날은 흐리게 막아요. dayTotals·dayPeople: 날짜별 합계와 기록한 사람({ me, partner }).
const MonthCalendar = ({ month, months = [], dateRange, onMonthChange, dayTotals, dayPeople = {}, plannedTotals = {}, selectedDate, onSelect, alwaysExpanded = false }) => {
  const [storedCollapsed, setCollapsed] = useState(readCollapsed);
  const collapsed = alwaysExpanded ? false : storedCollapsed;
  const [slide, setSlide] = useState(null); // { direction, month }: 펼친 상태에서 넘겨 들어온 달에만 모션
  const drag = useRef(null);
  const lastSwipe = useRef(0);
  const wheelLock = useRef(0);
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5)) - 1;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const today = toLocalDate(new Date());
  const cellProps = { today, dayTotals, dayPeople, plannedTotals };
  const isOutside = (date) => (dateRange ? date < dateRange.min || date > dateRange.max : !months.includes(date.slice(0, 7)) && !date.startsWith(month));

  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: lastDay }, (_, index) => `${month}-${pad(index + 1)}`),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));

  const monthIndexInList = months.indexOf(month);
  const prevMonth = monthIndexInList === -1 ? undefined : months[monthIndexInList + 1];
  const nextMonth = monthIndexInList > 0 ? months[monthIndexInList - 1] : undefined;

  const go = (direction) => {
    const target = direction === 'next' ? nextMonth : prevMonth;
    if (!target || !onMonthChange) return;
    setSlide({ direction, month: target });
    onMonthChange(target);
  };

  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    drag.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event) => {
    const start = drag.current;
    drag.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < SWIPE_PX || Math.abs(dx) < Math.abs(dy) * 1.5) return;
    lastSwipe.current = Date.now();
    go(dx < 0 ? 'next' : 'prev');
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
        <DayStrip month={month} months={months} onMonthChange={onMonthChange} selectedDate={selectedDate} onSelect={onSelect} cellProps={cellProps} isOutside={isOutside} />
      ) : (
        <div
          className="calendar-grid"
          role="grid"
          aria-label={`${monthIndex + 1}월 날짜별 지출`}
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => { drag.current = null; }}
          onClickCapture={onClickCapture}
          onWheel={onWheel}
        >
          <div className="calendar-weekdays" role="row">
            {WEEKDAYS.map((label) => <span key={label} role="columnheader">{label}</span>)}
          </div>
          <div className={`calendar-weeks${slide?.month === month ? ` is-slide-${slide.direction}` : ''}`} key={month}>
            {weeks.map((week) => (
              <div className={`calendar-week${week.includes(today) ? ' is-this-week' : ''}`} role="row" key={week.find(Boolean)}>
                {week.map((date, index) => (date
                  ? <DayCell key={date} {...cellProps} date={date} outside={isOutside(date)} selectedDate={selectedDate} onSelect={onSelect} />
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
