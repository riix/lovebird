import { Link } from 'react-router-dom';
import Icon from '../layout/Icon.jsx';
import AnniversaryMark from './AnniversaryMark.jsx';
import { formatWonApprox } from '../../utils/currency.js';
import { formatDaysLeft, formatLunarShort } from '../../utils/anniversary.js';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const formatDay = (date) => `${Number(date.slice(5, 7))}. ${Number(date.slice(8))}(${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;

// 대시보드 기념일 줄(DESIGN.md 3.18): 총액 영역과 분리해 그 밑(달력 위)에 둬요.
// 가장 가까운 기념일 하나 + '외 N개', 오른쪽 예상 금액. 누르면 기념일 시트.
// 등록한 기념일이 하나도 없으면 설정으로 가는 작은 안내만 보여요.
const AnniversaryStrip = ({ occurrences, today, isEmpty, onOpen }) => {
  if (!occurrences.length) {
    if (!isEmpty) return null;
    return (
      <Link className="anniversary-invite" to="/settings#anniversaries">
        <Icon name="cake" size={16} strokeWidth={1.8} />가족 기념일을 등록하면 미리 알려드려요<Icon name="chevronRight" size={14} strokeWidth={2.2} />
      </Link>
    );
  }
  const [first, ...rest] = occurrences;
  const expected = occurrences.reduce((sum, item) => sum + (item.expectedAmount || 0), 0);
  const meta = [first.date >= today ? formatDaysLeft(first.date, today) : null, formatDay(first.date), first.isLunar && !first.holiday ? formatLunarShort(first) : null].filter(Boolean);
  return (
    <button type="button" className="anniversary-strip" onClick={onOpen} aria-haspopup="dialog">
      <AnniversaryMark kind={first.kind} size={36} />
      <span className="anniversary-strip-main">
        <b>{first.name}{rest.length > 0 && <small> 외 {rest.length}개</small>}</b>
        <span>{meta.join(' · ')}</span>
      </span>
      {expected > 0 && <span className="anniversary-strip-amount">예상 <b>{formatWonApprox(expected)}</b></span>}
      <Icon name="chevronRight" size={16} strokeWidth={2.2} />
    </button>
  );
};

export default AnniversaryStrip;
