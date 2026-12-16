import { useEffect, useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import { formatMonth, formatShortMonth } from '../../utils/month.js';

const CLOSE_MS = 240;

// '월 선택' 시트: 아래에서 올라오고, 왼쪽에 연도·오른쪽에 그 해의 달(최신순), 고른 달에 체크.
const MonthSheet = ({ months, value, onSelect, onClose }) => {
  const [closing, setClosing] = useState(false);
  const closeRef = useRef(null);
  const years = months.reduce((result, item) => { (result[item.slice(0, 4)] ||= []).push(item); return result; }, {});

  const close = (next) => {
    if (closing) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setClosing(true);
    window.setTimeout(() => { if (next) onSelect(next); onClose(); }, reduceMotion ? 0 : CLOSE_MS);
  };

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className={`sheet-backdrop${closing ? ' is-closing' : ''}`} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="month-sheet" role="dialog" aria-modal="true" aria-labelledby="month-sheet-title">
        <div className="sheet-heading">
          <h2 id="month-sheet-title">월 선택</h2>
          <button type="button" className="sheet-close" ref={closeRef} onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
        </div>
        <div className="month-sheet-body">
          {/* 연도 키는 숫자처럼 오름차순으로 나열되므로 최신 연도가 위로 오게 다시 정렬해요. */}
          {Object.entries(years).sort(([a], [b]) => b.localeCompare(a)).map(([year, items]) => (
            <div className="month-sheet-year" key={year}>
              <b>{year}</b>
              <ul>
                {items.map((item) => (
                  <li key={item}>
                    <button type="button" className={item === value ? 'is-selected' : undefined} aria-current={item === value ? 'true' : undefined} onClick={() => close(item === value ? null : item)}>
                      {Number(item.slice(5))}월
                      {item === value && <Icon name="check" size={20} strokeWidth={2.4} />}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// '< 12월 ▾ >': 화살표는 목록에서 바로 앞뒤 달로(없으면 비활성화), 월 이름을 누르면 '월 선택' 시트.
// months: 최신순 목록(이번 달 + 기록이 있는 달).
const MonthNav = ({ months, value, onChange }) => {
  const [open, setOpen] = useState(false);
  const index = months.indexOf(value);
  const prevMonth = index === -1 ? undefined : months[index + 1];
  const nextMonth = index > 0 ? months[index - 1] : undefined;

  return (
    <div className="month-nav">
      <button type="button" className="month-step" onClick={() => onChange(prevMonth)} disabled={!prevMonth} aria-label={prevMonth ? `이전 달 (${formatMonth(prevMonth)})` : '이전 달'}>
        <Icon name="chevronLeft" size={22} strokeWidth={2.2} />
      </button>
      <button type="button" className="month-title" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={`${formatMonth(value)}, 월 선택`}>
        {formatShortMonth(value)}<Icon name="caretDown" size={16} strokeWidth={0} />
      </button>
      <button type="button" className="month-step" onClick={() => onChange(nextMonth)} disabled={!nextMonth} aria-label={nextMonth ? `다음 달 (${formatMonth(nextMonth)})` : '다음 달'}>
        <Icon name="chevronRight" size={22} strokeWidth={2.2} />
      </button>
      {open && <MonthSheet months={months} value={value} onSelect={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
};

export default MonthNav;
