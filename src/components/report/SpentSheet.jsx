import BottomSheet from '../common/BottomSheet.jsx';
import Icon from '../layout/Icon.jsx';
import ExpenseDayList from '../expense/ExpenseDayList.jsx';
import { formatCurrency } from '../../utils/currency.js';

// 지출 예산 '지금까지 쓴 돈' 시트(12/23 사용자 '둘 다 시트 별도로, 제목에 맞는 정보로'):
// 맨 위 합계·건수, 아래 그 달 실제 지출을 날짜별(최신 날짜 먼저)로 보기만. 나갈 예정은 없어요.
const SpentSheet = ({ title, rows, onClose }) => {
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const days = Object.entries(
    [...rows]
      .sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || ''))
      .reduce((result, expense) => { (result[expense.date] ||= []).push(expense); return result; }, {}),
  );
  return (
    <BottomSheet className="fixed-sheet spent-sheet" labelledBy="spent-sheet-title" onClose={onClose}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="spent-sheet-title">{title}</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="fixed-sheet-total">
            <span>합계 · {rows.length}건</span>
            <b>{formatCurrency(total)}<small>원</small></b>
          </div>
          <div className="month-sheet-body">
            {rows.length
              ? <section className="fixed-sheet-group category-sheet-list"><ExpenseDayList days={days} /></section>
              : <p className="dashboard-empty">아직 적은 지출이 없어요.</p>}
          </div>
        </>
      )}
    </BottomSheet>
  );
};

export default SpentSheet;
