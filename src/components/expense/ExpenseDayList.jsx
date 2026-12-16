import { Fragment, useState } from 'react';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import { getCategory } from '../../constants/categories.js';
import { formatCurrency } from '../../utils/currency.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const toUtc = (date) => Date.parse(`${date}T00:00:00Z`);
const formatMonthDay = (time) => {
  const day = new Date(time);
  return `${day.getUTCMonth() + 1}/${day.getUTCDate()}`;
};
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const pad = (value) => String(value).padStart(2, '0');
const localDate = (offset = 0) => {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
};
// 날짜 머리말: '12. 16(수)', 오늘·어제는 ' · 오늘' / ' · 어제'를 붙여요.
const formatDayHeading = (date) => {
  const weekday = WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()];
  const relative = date === localDate() ? '오늘' : date === localDate(-1) ? '어제' : '';
  return { label: `${Number(date.slice(5, 7))}. ${Number(date.slice(8))}(${weekday})`, relative };
};

// Label for the empty days between a newer and an older date group, or null when the days are consecutive.
const getGapLabel = (newerDate, olderDate) => {
  const first = toUtc(olderDate) + DAY_MS;
  const last = toUtc(newerDate) - DAY_MS;
  if (first > last) return null;
  const range = first === last ? formatMonthDay(first) : `${formatMonthDay(first)} ~ ${formatMonthDay(last)}`;
  return `${range} 지출 내역 없음`;
};

// 대시보드 지출 목록과 지출 내역 페이지가 함께 쓰는 날짜별 지출 묶음.
// '12. 16(수) · 오늘' 머리말(오른쪽에 그날 합계) 아래로 항목: 카테고리 아이콘, 메모, 시간·기록한 사람, 금액.
// 본인 지출은 수정·삭제할 수 있어요.
// days: [[date, rows], ...] 최신 날짜부터. dayTotals: 날짜별 합계(없으면 rows 합계).
// --enter-order(대시보드 날짜 선택 시 차례로 떠오름), data-reveal(지출 내역 inview)은 감싼 쪽 CSS가 골라 써요.
const ExpenseDayList = ({ days, dayTotals = {}, showGaps = false, onEditExpense, onDeleteExpense }) => {
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await onDeleteExpense(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      {days.map(([date, rows], index) => {
        const gapLabel = showGaps && index > 0 ? getGapLabel(days[index - 1][0], date) : null;
        const total = dayTotals[date] ?? rows.reduce((sum, item) => sum + item.amount, 0);
        const heading = formatDayHeading(date);
        return (
          <Fragment key={date}>
            {gapLabel && <div className="history-gap" role="separator" data-reveal><b aria-hidden="true">...</b><span>{gapLabel}</span></div>}
            <div className="history-day">
              <div className="history-date" style={{ '--enter-order': 0 }} data-reveal>
                <h3>{heading.label}{heading.relative && <span> · {heading.relative}</span>}</h3>
                <small>{formatCurrency(total)}원</small>
              </div>
              <div className="history-rows">
                {rows.map((expense, rowIndex) => {
                  const item = getCategory(expense.category);
                  const hasMemo = expense.merchant && expense.merchant !== item.label;
                  return (
                    <article className={`history-row${expense.person === 'partner' ? ' is-partner' : ''}`} key={expense.id} style={{ '--enter-order': rowIndex + 1 }} data-reveal>
                      <span className="category-mark" style={{ '--category-color': item.color }} title={item.label}><CategoryIcon name={item.icon} size={19} /></span>
                      <div className="expense-main">
                        <b>{expense.merchant || item.label}</b>
                        <span>
                          {expense.time && <>{expense.time} · </>}
                          <span className="expense-person"><i aria-hidden="true" />{expense.name}</span>
                          {hasMemo && <> · {item.label}</>}
                        </span>
                      </div>
                      <div className="expense-side">
                        <b className="expense-amount">{formatCurrency(expense.amount)}<small>원</small></b>
                        {expense.person === 'me' && onEditExpense && (
                          <div className="row-actions">
                            <button onClick={() => onEditExpense(expense)} aria-label={`${expense.merchant} 수정`}>수정</button>
                            <button onClick={() => setDeleteTarget(expense)} aria-label={`${expense.merchant} 삭제`}>삭제</button>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </Fragment>
        );
      })}
      {deleteTarget && (
        <ConfirmDialog
          title="이 지출을 삭제할까요?"
          message="삭제한 기록은 복구할 수 없습니다."
          onCancel={() => { if (!deleting) setDeleteTarget(null); }}
          onConfirm={handleConfirmDelete}
        />
      )}
    </>
  );
};

export default ExpenseDayList;
