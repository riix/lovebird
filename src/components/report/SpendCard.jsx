import Icon from '../layout/Icon.jsx';
import Odometer from '../common/Odometer.jsx';
import { formatCurrency, formatWonApprox } from '../../utils/currency.js';
import { signOf } from '../../utils/report.js';

const STALE_RECORD_DAYS = 3;
// 1억 원 이상이면 총액·각자 금액 글자를 줄이고 옆 버튼·비율은 다음 줄로 내려요.
export const LONG_AMOUNT = 100000000;
// 각자 칸 막대 아래: 오늘 기록했으면 오늘 쓴 돈(지난 날짜 지출만 적었으면 '오늘 기록했어요'), 아니면 마지막 기록 후 지난 날(3일 이상이면 강조), 기록이 없으면 시작 안내.
const RecordAge = ({ days, todayAmount }) => {
  if (days === null) return <span className="total-person-age">아직 기록이 없어요</span>;
  if (days === 0 && todayAmount > 0) return <span className="total-person-age">오늘 {formatCurrency(todayAmount)}원 썼어요</span>;
  if (days === 0) return <span className="total-person-age">오늘 기록했어요</span>;
  if (days === 1) return <span className="total-person-age">어제 기록했어요</span>;
  if (days >= STALE_RECORD_DAYS) return <span className="total-person-age is-stale">기록한 지 {days}일이나 지났어요</span>;
  return <span className="total-person-age">기록한 지 {days}일 지났어요</span>;
};

// 각자 칸의 남은 돈(12/23 사용자: 비율은 그대로 두고 한 줄 더하기). 예산을 안 적은 사람은 줄이 없어요.
const PersonLeft = ({ left }) => (left === null || left === undefined ? null : (
  <span className={`total-person-left${left < 0 ? ' is-over' : ''}`}>{left < 0 ? '넘은 돈' : '남은 돈'} <b>{signOf(left)}{formatWonApprox(Math.abs(left))}</b></span>
));

// 쓴 돈 카드의 내용: 이름 → 쓴 돈·비율 → 막대 → 남은 돈 → 오늘 쓴 돈. 대시보드 각자 칸과 한 달 시트 맨 위가 같이 써요(12/23 사용자 '각자 카드 디자인을 그대로 연속').
// shares: [{ tone, percent }]. 한 사람이면 하나, '합쳐서'는 두 사람(막대를 나눠 칠하고 비율 앞에 사람 색 점).
const SpendCard = ({ name, amount, shares, left, days, todayAmount, rollKey = '', linked = false }) => (
  <>
    <span className="total-person-name"><i />{name}{linked && <Icon name="chevronRight" size={14} strokeWidth={2.2} />}</span>
    <span className={`total-person-amount${amount >= LONG_AMOUNT ? ' is-long' : ''}`}>
      <Odometer key={`${rollKey}-${amount}`} value={amount} /><small>원</small>
      <b className="total-person-percents">
        {shares.map(({ tone, percent }) => (
          <span key={tone} className={`total-person-percent is-${tone}`}>{shares.length > 1 && <i aria-hidden="true" />}<Odometer key={`${rollKey}-${percent}`} value={percent} />%</span>
        ))}
      </b>
    </span>
    <span className="total-person-bar" aria-hidden="true">{shares.map(({ tone, percent }) => <span key={`${rollKey}-${tone}-${percent}`} className={`is-${tone}`} style={{ width: `${percent}%` }} />)}</span>
    <PersonLeft left={left} />
    <RecordAge days={days} todayAmount={todayAmount} />
  </>
);

export default SpendCard;
