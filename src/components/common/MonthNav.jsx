import Icon from '../layout/Icon.jsx';
import { formatMonth } from '../../utils/month.js';

// months: 최신순 목록. 이전/다음 버튼은 목록에서 바로 앞뒤 달로 이동하고, 없으면 비활성화
const MonthNav = ({ months, value, onChange }) => {
  const index = months.indexOf(value);
  const prevMonth = index === -1 ? undefined : months[index + 1];
  const nextMonth = index > 0 ? months[index - 1] : undefined;

  return (
    <div className="month-nav">
      <button type="button" className="month-step" onClick={() => onChange(prevMonth)} disabled={!prevMonth} aria-label={prevMonth ? `이전 달 (${formatMonth(prevMonth)})` : '이전 달'}>
        <Icon name="chevronLeft" size={18} />
      </button>
      <label className="month-select">
        <span className="sr-only">조회 월</span>
        <select value={value} onChange={(event) => onChange(event.target.value)} aria-label="조회 월 선택">
          {months.map((item) => <option key={item} value={item}>{formatMonth(item)}</option>)}
        </select>
      </label>
      <button type="button" className="month-step" onClick={() => onChange(nextMonth)} disabled={!nextMonth} aria-label={nextMonth ? `다음 달 (${formatMonth(nextMonth)})` : '다음 달'}>
        <Icon name="chevronRight" size={18} />
      </button>
    </div>
  );
};

export default MonthNav;
