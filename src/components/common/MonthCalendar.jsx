import { useState } from 'react';
import Icon from '../layout/Icon.jsx';
import { formatCurrency } from '../../utils/currency.js';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const COLLAPSED_KEY = 'inko.calendarCollapsed';

const pad = (value) => String(value).padStart(2, '0');

const toLocalDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// 날짜 아래 합계는 그대로 쓰고(93,367), 칸을 넘는 100만 원 이상만 "123만"처럼 줄여요.
export const formatDayAmount = (amount) => (amount < 1000000 ? formatCurrency(amount) : `${Math.round(amount / 10000)}만`);

const readCollapsed = () => {
  try { return window.localStorage.getItem(COLLAPSED_KEY) === '1'; } catch { return false; }
};

// 숫자만 있는 이번 달 달력: 날짜 아래 그날 합계. 오늘은 검정 원, 지나지 않은 날·지출 없는 날은 흐리게,
// 이번 주는 옅은 노랑 줄, 고른 날은 초록 원. 아래 화살표로 한 주(고른 날 > 오늘 > 첫 주)만 남기고 접어요.
const MonthCalendar = ({ month, dayTotals, selectedDate, onSelect }) => {
  const [collapsed, setCollapsed] = useState(readCollapsed);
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
  const focusWeek = weeks.find((week) => selectedDate && week.includes(selectedDate))
    || weeks.find((week) => week.includes(today))
    || weeks[0];
  const shownWeeks = collapsed ? [focusWeek] : weeks;

  const toggle = () => {
    setCollapsed((value) => {
      try { window.localStorage.setItem(COLLAPSED_KEY, value ? '0' : '1'); } catch { /* 저장 못 해도 접기는 동작 */ }
      return !value;
    });
  };

  return (
    <div className={`month-calendar${collapsed ? ' is-collapsed' : ''}`}>
      <div className="calendar-grid" role="grid" aria-label={`${monthIndex + 1}월 날짜별 지출`}>
        <div className="calendar-weekdays" role="row">
          {WEEKDAYS.map((label) => <span key={label} role="columnheader">{label}</span>)}
        </div>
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
      <button type="button" className="calendar-toggle" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? '달력 펼치기' : '이번 주만 보기'}>
        <Icon name={collapsed ? 'chevronDown' : 'chevronUp'} size={26} strokeWidth={2.4} />
      </button>
    </div>
  );
};

export default MonthCalendar;
