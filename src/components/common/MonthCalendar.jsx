import { formatCurrency } from '../../utils/currency.js';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

const pad = (value) => String(value).padStart(2, '0');

const toLocalDate = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// 칸이 좁아서 1만 원 이상은 "3.6만", "12만"처럼 줄여 보여줘요.
export const formatCompactAmount = (amount) => {
  if (amount < 10000) return formatCurrency(amount);
  const man = amount / 10000;
  return `${man >= 100 ? Math.round(man) : Math.round(man * 10) / 10}만`;
};

// 이번 달 달력: 칸마다 그날 가장 큰 지출 한 줄(누가 썼는지 색 띠)과 그날 합계.
// 이번 주는 노랑 배경, 오늘은 검정 테두리와 날짜 배지. 누르면 그날을 선택해요.
const MonthCalendar = ({ month, dayTotals, dayTops, selectedDate, onSelect, myName, partnerName }) => {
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

  return (
    <div className="month-calendar" role="grid" aria-label={`${monthIndex + 1}월 날짜별 지출`}>
      <div className="calendar-weekdays" role="row">
        {WEEKDAYS.map((label) => <span key={label} role="columnheader">{label}</span>)}
      </div>
      {weeks.map((week) => {
        const isThisWeek = week.includes(today);
        return (
          <div className="calendar-week" role="row" key={week.find(Boolean)}>
            {week.map((date, index) => {
              if (!date) return <span className="calendar-day is-blank" role="gridcell" key={`blank-${index}`} />;
              const amount = dayTotals[date] || 0;
              const top = dayTops[date];
              const day = Number(date.slice(8));
              const classes = ['calendar-day'];
              if (isThisWeek) classes.push('is-this-week');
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
                  {top && (
                    <span className={`calendar-chip${top.person === 'partner' ? ' is-partner' : ''}`}>
                      −{formatCompactAmount(top.amount)}<span className="calendar-chip-memo"> {top.merchant}</span>
                    </span>
                  )}
                  {amount > 0 && <span className="calendar-amount">{formatCompactAmount(amount)}</span>}
                </button>
              );
            })}
          </div>
        );
      })}
      <div className="calendar-legend">
        <span><i className="legend-box legend-mine" />{myName}</span>
        <span><i className="legend-box legend-partner" />{partnerName}</span>
        <span><i className="legend-box legend-week" />이번 주</span>
        <small>칸 아래 숫자는 그날 합계 · 누르면 그날 지출만 보여요</small>
      </div>
    </div>
  );
};

export default MonthCalendar;
