import { useEffect, useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import { getCategory } from '../../constants/categories.js';
import { formatCurrency } from '../../utils/currency.js';

const CLOSE_MS = 240;
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const formatDay = (date) => `${Number(date.slice(5, 7))}. ${Number(date.slice(8))}(${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;
const sum = (rows) => rows.reduce((total, row) => total + row.amount, 0);

// 고정 지출 한 줄(읽기 전용): 지출 목록과 같은 모양, 시간 자리에 반복일. 나갈 예정은 흐리게.
const Row = ({ expense }) => {
  const item = getCategory(expense.category);
  const hasMemo = expense.merchant && expense.merchant !== item.label;
  return (
    <article className={`history-row${expense.person === 'partner' ? ' is-partner' : ''}${expense.planned ? ' is-planned' : ''}`}>
      <span className="category-mark" style={{ '--category-color': item.color }} title={item.label}><CategoryIcon name={item.icon} size={19} /></span>
      <div className="expense-main">
        <div className="expense-title"><b>{expense.merchant || item.label}</b></div>
        <span>
          <span className="expense-person"><i aria-hidden="true" />{expense.name}</span>
          {hasMemo && <> · {item.label}</>} <time className="expense-time">{formatDay(expense.date)}</time>
        </span>
      </div>
      <div className="expense-side"><b className="expense-amount">{formatCurrency(expense.amount)}<small>원</small></b></div>
    </article>
  );
};

const Group = ({ title, rows }) => (rows.length ? (
  <section className="fixed-sheet-group">
    <h3><span>{title} <small>{rows.length}건</small></span><b>{formatCurrency(sum(rows))}원</b></h3>
    {rows.map((expense) => <Row key={expense.id} expense={expense} />)}
  </section>
) : null);

// '이번 달 고정 지출' 시트: 월 선택 시트와 같은 모양으로 아래에서 올라와요.
// 맨 위 합계, 그 아래 나갔어요(자동 기록된 것)·나갈 예정(흐리게)을 반복일 순으로.
const FixedExpenseSheet = ({ month, done, upcoming, onClose }) => {
  const [closing, setClosing] = useState(false);
  const closeRef = useRef(null);

  const close = () => {
    if (closing) return;
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    setClosing(true);
    window.setTimeout(onClose, reduceMotion ? 0 : CLOSE_MS);
  };

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className={`sheet-backdrop${closing ? ' is-closing' : ''}`} onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div className="month-sheet fixed-sheet" role="dialog" aria-modal="true" aria-labelledby="fixed-sheet-title">
        <div className="sheet-heading">
          <h2 id="fixed-sheet-title">{Number(month.slice(5))}월 고정 지출</h2>
          <button type="button" className="sheet-close" ref={closeRef} onClick={close} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
        </div>
        <div className="fixed-sheet-total">
          <span>합계 · {done.length + upcoming.length}건</span>
          <b>{formatCurrency(sum(done) + sum(upcoming))}<small>원</small></b>
        </div>
        <div className="month-sheet-body">
          <Group title="나갔어요" rows={done} />
          <Group title="나갈 예정" rows={upcoming} />
        </div>
      </div>
    </div>
  );
};

export default FixedExpenseSheet;
