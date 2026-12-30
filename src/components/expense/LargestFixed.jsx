import Icon from '../layout/Icon.jsx';
import { formatCurrency } from '../../utils/currency.js';
import { formatDay } from '../../utils/month.js';
import { byRecurringDate } from '../../utils/recurring.js';
import { tipWhenCut } from '../../utils/tooltip.js';

const LARGEST_COUNT = 3;

// 지출 내역 목록 위 고정 지출 카드(DESIGN.md 3.7.4): 그 달 고정 지출 합계 줄(누르면 전체 시트) + 금액이 큰 3건.
// rows: 그 달 고정 지출(이미 나간 것 + 나갈 예정, 화면에서 고른 조건 적용). title: '12월 고정 지출'. onOpen: 합계 줄을 누르면 여는 시트.
const LargestFixed = ({ rows, title, showPlannedNote, onOpen }) => {
  if (!rows.length) return null;
  const largest = [...rows].sort((a, b) => b.amount - a.amount || byRecurringDate(a, b)).slice(0, LARGEST_COUNT);
  const total = rows.reduce((sum, expense) => sum + expense.amount, 0);
  return (
    <section className="largest-fixed" aria-labelledby="largest-fixed-title">
      <button type="button" className="largest-fixed-total" aria-haspopup="dialog" onClick={onOpen}>
        <span>{title} · {rows.length}건{showPlannedNote && <small>나갈 예정 포함</small>}</span>
        <b>{formatCurrency(total)}원<Icon name="chevronRight" size={16} strokeWidth={2.2} /></b>
      </button>
      <h2 id="largest-fixed-title">매달 크게 나가는 돈</h2>
      <ol>
        {largest.map((expense) => {
          const name = expense.merchant || expense.categoryLabel;
          return (
            <li key={expense.id} className={expense.planned ? 'is-planned' : undefined}>
              <span className="largest-fixed-name" {...tipWhenCut(name)}>{name}</span>
              <time dateTime={expense.date}>{formatDay(expense.date)}</time>
              {expense.planned && <span className="sr-only">나갈 예정</span>}
              <b>{formatCurrency(expense.amount)}원</b>
            </li>
          );
        })}
      </ol>
    </section>
  );
};

export default LargestFixed;
