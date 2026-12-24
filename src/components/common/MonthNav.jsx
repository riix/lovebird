import { useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from '../layout/Icon.jsx';
import BottomSheet from './BottomSheet.jsx';
import { formatMonth, formatShortMonth, getCurrentMonth, getNextMonth, shiftMonth } from '../../utils/month.js';
import { tip } from '../../utils/tooltip.js';

// '월 선택' 시트: 아래에서 올라오고, 왼쪽에 연도·오른쪽에 그 해의 달(최신순), 고른 달에 체크.
const MonthSheet = ({ months, value, onSelect, onClose }) => {
  const years = months.reduce((result, item) => { (result[item.slice(0, 4)] ||= []).push(item); return result; }, {});

  return (
    <BottomSheet className="is-narrow" labelledBy="month-sheet-title" onClose={onClose}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="month-sheet-title">월 선택</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="month-sheet-body">
            {/* 연도 키는 숫자처럼 오름차순으로 나열되므로 최신 연도가 위로 오게 다시 정렬해요. */}
            {Object.entries(years).sort(([a], [b]) => b.localeCompare(a)).map(([year, items]) => (
              <div className="month-sheet-year" key={year}>
                <b>{year}</b>
                <ul>
                  {items.map((item) => (
                    <li key={item}>
                      <button type="button" className={item === value ? 'is-selected' : undefined} aria-current={item === value ? 'true' : undefined} onClick={() => close(item === value ? undefined : () => onSelect(item))}>
                        {Number(item.slice(5))}월
                        {item === value && <Icon name="check" size={20} strokeWidth={2.4} />}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </>
      )}
    </BottomSheet>
  );
};

// 화살표 툴팁: 오늘 기준으로 '지난달'·'이번 달'·'다음 달', 그 밖의 달은 달 이름('10월').
const stepLabel = (month) => {
  if (!month) return null;
  const current = getCurrentMonth();
  if (month === current) return '이번 달';
  if (month === shiftMonth(current, -1)) return '지난달';
  return month === getNextMonth() ? '다음 달' : formatShortMonth(month);
};

// '< 12월 ▾ >': 화살표는 목록에서 바로 앞뒤 달로(없으면 비활성화), 월 이름을 누르면 '월 선택' 시트.
// months: 최신순 목록(이번 달 + 기록이 있는 달).
const MonthNav = ({ months, value, onChange }) => {
  const [open, setOpen] = useState(false);
  const index = months.indexOf(value);
  const prevMonth = index === -1 ? undefined : months[index + 1];
  const nextMonth = index > 0 ? months[index - 1] : undefined;
  // '2025년 12월'이면 연도를 따로 감싸요(한 줄로 나란히, 모바일은 연도만 조금 작게).
  const [monthName, year] = formatShortMonth(value).split(' ').reverse();

  return (
    <div className="month-nav">
      <button type="button" className="month-step" onClick={() => onChange(prevMonth)} disabled={!prevMonth} {...tip(stepLabel(prevMonth))} aria-label={prevMonth ? `이전 달 (${formatMonth(prevMonth)})` : '이전 달'}>
        <Icon name="chevronLeft" size={22} strokeWidth={2.2} />
      </button>
      <button type="button" className="month-title" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${formatMonth(value)}, 월 선택`}>
        {year && <span className="month-title-year">{year} </span>}{monthName}<Icon name="caretDown" size={16} strokeWidth={0} />
      </button>
      <button type="button" className="month-step" onClick={() => onChange(nextMonth)} disabled={!nextMonth} {...tip(stepLabel(nextMonth))} aria-label={nextMonth ? `다음 달 (${formatMonth(nextMonth)})` : '다음 달'}>
        <Icon name="chevronRight" size={22} strokeWidth={2.2} />
      </button>
      {/* PC 두 칸의 붙어 있는 왼쪽 칸(sticky) 안에 그리면 오른쪽 칸이 시트 위로 비쳐서, 화면 맨 바깥에 그려요. */}
      {open && createPortal(<MonthSheet months={months} value={value} onSelect={onChange} onClose={() => setOpen(false)} />, document.body)}
    </div>
  );
};

export default MonthNav;
