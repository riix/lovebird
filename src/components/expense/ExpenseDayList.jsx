import { Fragment, useState } from 'react';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import DayOdometer from '../common/DayOdometer.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import { getCategory } from '../../constants/categories.js';
import { formatCurrency } from '../../utils/currency.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const toUtc = (date) => Date.parse(`${date}T00:00:00Z`);
const formatMonthDay = (time) => {
  const day = new Date(time);
  return `${day.getUTCMonth() + 1}/${day.getUTCDate()}`;
};
const formatWeekday = (date) => new Intl.DateTimeFormat('ko-KR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));

// Label for the empty days between a newer and an older date group, or null when the days are consecutive.
const getGapLabel = (newerDate, olderDate) => {
  const first = toUtc(olderDate) + DAY_MS;
  const last = toUtc(newerDate) - DAY_MS;
  if (first > last) return null;
  const range = first === last ? formatMonthDay(first) : `${formatMonthDay(first)} ~ ${formatMonthDay(last)}`;
  return `${range} 지출 내역 없음`;
};

// 대시보드 지출 목록과 지출 내역 페이지가 함께 쓰는 날짜별 지출 묶음.
// 날짜 카드(MON/19) 밑에 한글 요일과 그날 합계, 오른쪽에 그날 항목. 본인 지출은 수정·삭제할 수 있어요.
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
        return (
          <Fragment key={date}>
            {gapLabel && <div className="history-gap" role="separator" data-reveal><b aria-hidden="true">...</b><span>{gapLabel}</span></div>}
            <div className="history-day">
              <div className="history-date" style={{ '--enter-order': 0 }} data-reveal>
                <DayOdometer date={date} />
                <span className="history-weekday">{formatWeekday(date)}</span>
                <small>{formatCurrency(total)}원</small>
              </div>
              <div className="history-rows">
                {rows.map((expense, rowIndex) => {
                  const item = getCategory(expense.category);
                  return (
                    <article className={`history-row${expense.person === 'partner' ? ' is-partner' : ''}`} key={expense.id} style={{ '--enter-order': rowIndex + 1 }} data-reveal>
                      <span className="category-mark" style={{ '--category-color': item.color }} title={item.label}><CategoryIcon name={item.icon} size={19} /></span>
                      <div className="expense-main">
                        <b>{expense.merchant || item.label}</b>
                        <span>{expense.name} · {item.label} · {expense.time}</span>
                      </div>
                      <b className="expense-amount">−{formatCurrency(expense.amount)}<small>원</small></b>
                      {expense.person === 'me' && onEditExpense
                        ? (
                          <div className="row-actions">
                            <button onClick={() => onEditExpense(expense)} aria-label={`${expense.merchant} 수정`}>수정</button>
                            <button onClick={() => setDeleteTarget(expense)} aria-label={`${expense.merchant} 삭제`}>삭제</button>
                          </div>
                        )
                        : <span className="readonly-label">상대방 기록</span>}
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
