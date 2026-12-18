import { Link } from 'react-router-dom';
import Icon from '../layout/Icon.jsx';
import AnniversaryMark from './AnniversaryMark.jsx';
import { formatWonApprox } from '../../utils/currency.js';
import { formatDaysLeft, formatLunarShort } from '../../utils/anniversary.js';
import { sumExpected, sumSpent } from './AnniversarySheet.jsx';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const formatDay = (date) => `${Number(date.slice(5, 7))}. ${Number(date.slice(8))}(${WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]})`;

// 대시보드 기념일 줄(DESIGN.md 3.18): 총액 영역과 분리해 그 밑(달력 위)에 둬요.
// 가장 가까운 기념일 하나 + '외 N개', 오른쪽 예상 금액. 누르면 기념일 시트.
// 등록한 기념일이 하나도 없으면 설정으로 가는 작은 안내만 보여요.
// 오른쪽 금액: 오늘 이후 기념일의 예상 합계. 모두 지났으면 연결한 지출 합계('썼어요'), 없으면 금액 없음.
const AnniversaryStrip = ({ occurrences, today, spending, isEmpty, onOpen }) => {
  if (!occurrences.length) {
    if (!isEmpty) return null;
    return (
      <Link className="anniversary-invite" to="/settings#anniversaries">
        <Icon name="cake" size={16} strokeWidth={1.8} />가족 기념일을 등록하면 미리 알려드려요<Icon name="chevronRight" size={14} strokeWidth={2.2} />
      </Link>
    );
  }
  const [first, ...rest] = occurrences;
  const expected = sumExpected(occurrences, today);
  const spent = expected ? 0 : sumSpent(occurrences, today, spending);
  const meta = [first.date >= today ? formatDaysLeft(first.date, today) : null, formatDay(first.date), first.isLunar && !first.holiday ? formatLunarShort(first) : null].filter(Boolean);
  return (
    <button type="button" className="anniversary-strip" onClick={onOpen} aria-haspopup="dialog">
      <AnniversaryMark kind={first.kind} size={36} />
      <span className="anniversary-strip-main">
        <b>{first.name}{rest.length > 0 && <small> 외 {rest.length}개</small>}</b>
        <span>{meta.join(' · ')}</span>
      </span>
      {expected > 0 && <span className="anniversary-strip-amount">예상 <b>{formatWonApprox(expected)}</b></span>}
      {spent > 0 && <span className="anniversary-strip-amount is-spent">썼어요 <b>{formatWonApprox(spent)}</b></span>}
      <Icon name="chevronRight" size={16} strokeWidth={2.2} />
    </button>
  );
};

export default AnniversaryStrip;
