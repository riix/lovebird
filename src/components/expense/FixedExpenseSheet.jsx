import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import { getCategory } from '../../constants/categories.js';
import { formatCurrency } from '../../utils/currency.js';
import { tipWhenCut } from '../../utils/tooltip.js';
import { formatDay } from '../../utils/month.js';

const sum = (rows) => rows.reduce((total, row) => total + row.amount, 0);

// 고정 지출 한 줄(읽기 전용): 지출 목록과 같은 모양, 시간 자리에 반복일. 나갈 예정은 흐리게.
const Row = ({ expense }) => {
  const item = getCategory(expense.category);
  const hasMemo = expense.merchant && expense.merchant !== item.label;
  return (
    <article className={`history-row${expense.person === 'partner' ? ' is-partner' : expense.person === 'gone' ? ' is-gone' : ''}${expense.planned ? ' is-planned' : ''}`}>
      <span className="category-mark" style={{ '--category-color': item.color }}><CategoryIcon name={item.icon} size={19} /></span>
      <div className="expense-main">
        <div className="expense-title"><b {...tipWhenCut(expense.merchant || item.label)}>{expense.merchant || item.label}</b></div>
        <span>
          <span className="expense-person"><i aria-hidden="true" />{expense.name}</span>
          {hasMemo && <> · {expense.detailLabel}</>} <time className="expense-time">{formatDay(expense.date)}</time>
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
// 맨 위 합계, 그 아래 나갈 예정(흐리게) → 나갔어요(자동 기록된 것), 각각 반복일 순으로.
// title을 주면 그 제목으로(지출 예산 '남은 고정 지출' 시트는 done 없이 나갈 예정만, 12/23 사용자 '제목에 맞는 정보로').
const FixedExpenseSheet = ({ month, done, upcoming, title, onClose }) => (
  <BottomSheet className="fixed-sheet" labelledBy="fixed-sheet-title" onClose={onClose}>
    {(close) => (
      <>
        <div className="sheet-heading">
          <h2 id="fixed-sheet-title">{title || `${Number(month.slice(5))}월 고정 지출`}</h2>
          <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
        </div>
        <div className="fixed-sheet-total">
          <span>합계 · {done.length + upcoming.length}건</span>
          <b>{formatCurrency(sum(done) + sum(upcoming))}<small>원</small></b>
        </div>
        <div className="month-sheet-body">
          <Group title="나갈 예정" rows={upcoming} />
          <Group title="나갔어요" rows={done} />
        </div>
      </>
    )}
  </BottomSheet>
);

export default FixedExpenseSheet;
