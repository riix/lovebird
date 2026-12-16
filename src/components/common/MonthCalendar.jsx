import { useEffect, useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import { formatCurrency } from '../../utils/currency.js';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
// 접힘(한 주)이 기본이고, 펼쳐 둔 경우만 기기에 저장해요.
const EXPANDED_KEY = 'inko.calendarExpanded';
const SWIPE_PX = 40;
const WHEEL_LOCK_MS = 450;

const pad = (value) => String(value).padStart(2, '0');

const toLocalDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// 날짜 아래 합계는 그대로 쓰고(93,367), 칸을 넘는 100만 원 이상만 "123만"처럼 줄여요.
export const formatDayAmount = (amount) => (amount < 1000000 ? formatCurrency(amount) : `${Math.round(amount / 10000)}만`);

const readCollapsed = () => {
  try { return window.localStorage.getItem(EXPANDED_KEY) !== '1'; } catch { return true; }
};

// 숫자만 있는 이번 달 달력: 날짜 아래 그날 합계. 오늘은 검정 원, 지나지 않은 날·지출 없는 날은 흐리게,
// 이번 주는 옅은 줄, 고른 날은 초록 원. 기본은 한 주(고른 날 > 오늘 > 첫 주)만 보이게 접혀 있고 화살표로 펼쳐요.
// 좌우로 밀면(터치·마우스 끌기·트랙패드 가로 스크롤) 접힌 상태는 앞뒤 주로, 펼친 상태는 앞뒤 달로 넘어가요.
// 주를 넘기다 달 경계를 지나면 그 달로 바뀌어요(이전 달이면 마지막 주부터). months: 갈 수 있는 달(최신순).
const MonthCalendar = ({ month, months = [], onMonthChange, dayTotals, selectedDate, onSelect }) => {
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [weekPick, setWeekPick] = useState(null); // { month, index | 'last' }: 넘겨서 고른 주. 없으면 기본 주
  const [slide, setSlide] = useState(null); // { direction: 'next' | 'prev', key }: 넘겨서 들어온 화면에만 모션
  const drag = useRef(null);
  const lastSwipe = useRef(0);
  const wheelLock = useRef(0);
  const year = Number(month.slice(0, 4));
  const monthIndex = Number(month.slice(5)) - 1;
  const lastDay = new Date(year, monthIndex + 1, 0).getDate();
  const firstWeekday = new Date(year, monthIndex, 1).getDay();
  const today = toLocalDate(new Date());

  const cells = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: lastDay }, (_, index) => `${month}-${pad(index + 1)}`),
  ];
  while (cells.length % 7) cells.push(null);
  const weeks = Array.from({ length: cells.length / 7 }, (_, index) => cells.slice(index * 7, index * 7 + 7));
  const selectedWeek = weeks.findIndex((week) => selectedDate && week.includes(selectedDate));
  const todayWeek = weeks.findIndex((week) => week.includes(today));
  const defaultWeek = selectedWeek >= 0 ? selectedWeek : Math.max(0, todayWeek);
  const picked = weekPick?.month === month ? weekPick.index : null;
  const currentWeek = picked === 'last' ? weeks.length - 1 : Math.min(picked ?? defaultWeek, weeks.length - 1);
  const viewKey = `${month}-${collapsed ? currentWeek : 'all'}`;
  const shownWeeks = collapsed ? [weeks[currentWeek]] : weeks;

  // 날짜를 고르면 그 주를 기준으로
  useEffect(() => { if (selectedDate) setWeekPick(null); }, [selectedDate]);

  const monthIndexInList = months.indexOf(month);
  const prevMonth = monthIndexInList === -1 ? undefined : months[monthIndexInList + 1];
  const nextMonth = monthIndexInList > 0 ? months[monthIndexInList - 1] : undefined;

  const go = (direction) => {
    const step = direction === 'next' ? 1 : -1;
    if (collapsed && currentWeek + step >= 0 && currentWeek + step < weeks.length) {
      setWeekPick({ month, index: currentWeek + step });
      setSlide({ direction, key: `${month}-${currentWeek + step}` });
      return;
    }
    const target = direction === 'next' ? nextMonth : prevMonth;
    if (!target || !onMonthChange) return;
    // 접힌 상태로 달을 넘으면 다음 달은 첫 주부터, 이전 달은 마지막 주부터
    setWeekPick(collapsed ? { month: target, index: direction === 'next' ? 0 : 'last' } : null);
    setSlide({ direction, key: target });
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
    setWeekPick(null);
    setSlide(null);
  };

  return (
    <div className={`month-calendar${collapsed ? ' is-collapsed' : ''}`}>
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
        <div className={`calendar-weeks${slide && viewKey.startsWith(slide.key) ? ` is-slide-${slide.direction}` : ''}`} key={viewKey}>
        {shownWeeks.map((week) => (
          <div className={`calendar-week${week.includes(today) ? ' is-this-week' : ''}`} role="row" key={week.find(Boolean)}>
            {week.map((date, index) => {
              if (!date) return <span className="calendar-day is-blank" role="gridcell" key={`blank-${index}`} />;
              const amount = dayTotals[date] || 0;
              const day = Number(date.slice(8));
              const classes = ['calendar-day'];
              if (index === 0) classes.push('is-sunday');
              if (index === 6) classes.push('is-saturday');
              if (date === today) classes.push('is-today');
              if (date === selectedDate) classes.push('is-selected');
              if (date > today) classes.push('is-future');
              if (amount) classes.push('has-amount');
              return (
                <button
                  type="button"
                  role="gridcell"
                  className={classes.join(' ')}
                  key={date}
                  aria-pressed={date === selectedDate}
                  aria-label={`${day}일${date === today ? ' 오늘' : ''}, ${amount ? `${formatCurrency(amount)}원` : '지출 없음'}`}
                  onClick={() => onSelect(date === selectedDate ? null : date)}
                >
                  <span className="calendar-date">{day}</span>
                  <span className="calendar-amount">{amount > 0 ? formatDayAmount(amount) : ''}</span>
                </button>
              );
            })}
          </div>
        ))}
        </div>
      </div>
      <button type="button" className="calendar-toggle" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? '달력 펼치기' : '이번 주만 보기'}>
        <Icon name={collapsed ? 'chevronDown' : 'chevronUp'} size={26} strokeWidth={2.4} />
      </button>
    </div>
  );
};

export default MonthCalendar;
