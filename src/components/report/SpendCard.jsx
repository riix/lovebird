import Icon from '../layout/Icon.jsx';
import Odometer from '../common/Odometer.jsx';
import PersonDots from '../common/PersonDots.jsx';
import { formatCurrency, formatWonApprox } from '../../utils/currency.js';
import { getSpentPercent, signOf } from '../../utils/report.js';

const STALE_RECORD_DAYS = 3;
// 1억 원 이상이면 총액·각자 금액 글자를 줄이고 옆 버튼·비율은 다음 줄로 내려요.
export const LONG_AMOUNT = 100000000;
// 대시보드 각자 칸 바로 아래(12/24 사용자 '프레임 아래로', 한 달 시트에는 없음): 오늘 기록했으면 오늘 쓴 돈(지난 날짜 지출만 적었으면 '오늘 기록했어요'), 아니면 마지막 기록 후 지난 날(3일 이상이면 강조), 기록이 없으면 시작 안내.
export const RecordAge = ({ days, todayAmount }) => {
  if (days === null) return <span className="total-person-age">아직 기록이 없어요</span>;
  if (days === 0 && todayAmount > 0) return <span className="total-person-age">오늘 {formatCurrency(todayAmount)}원 썼어요</span>;
  if (days === 0) return <span className="total-person-age">오늘 기록했어요</span>;
  if (days === 1) return <span className="total-person-age">어제 기록했어요</span>;
  if (days >= STALE_RECORD_DAYS) return <span className="total-person-age is-stale">기록한 지 {days}일이나 지났어요</span>;
  return <span className="total-person-age">기록한 지 {days}일 지났어요</span>;
};

// 각자 칸의 남은 돈(12/23 사용자). 예산이 없으면 이 자리에 note가 나와요.
const PersonLeft = ({ left }) => (left === null || left === undefined ? null : (
  <span className={`total-person-left${left < 0 ? ' is-over' : ''}`}>{left < 0 ? '넘은 돈' : '남은 돈'} <b>{signOf(left)}{formatWonApprox(Math.abs(left))}</b></span>
));

// 쓴 돈 카드의 내용: 이름 → 쓴 돈·% → 막대 → 남은 돈(또는 note). 대시보드 각자 칸과 한 달 시트 맨 위가 같이 써요(12/23 사용자 '각자 카드 디자인을 그대로 연속').
// 막대와 %는 예산 중 쓴 비율(12/23 사용자). 예산을 넘으면 빨강으로 꽉 차요. budget이 없으면 % 없이 빈 막대로 자리만 지켜요(0%는 예산은 있고 아직 안 쓴 것).
// hideEmptyBar: 예산이 없으면 빈 막대도 숨겨요(함께 카드, 12/25 사용자).
// amountLabel: 이름 옆 작은 글자(한 달 시트의 '지금까지 쓴 돈'). tone: 'me' | 'partner' | 'both', 혼자 쓰는 합계는 없음(점 없음)
const SpendCard = ({ name, amountLabel, tone, amount, budget, left, note, hideEmptyBar = false, rollKey = '', linked = false }) => {
  const percent = getSpentPercent(amount, budget);
  const over = percent !== null && amount > budget;
  return (
    <>
      <span className="total-person-name">{tone && <PersonDots tone={tone} />}{name}{amountLabel && <small>{amountLabel}</small>}{linked && <Icon name="chevronRight" size={14} strokeWidth={2.2} />}</span>
      <span className={`total-person-amount${amount >= LONG_AMOUNT ? ' is-long' : ''}`}>
        <Odometer key={`${rollKey}-${amount}`} value={amount} /><small>원</small>
        {percent !== null && <b className={`total-person-percent${over ? ' is-over' : ''}`}><span className="sr-only">예산 중 </span><Odometer key={`${rollKey}-${percent}`} value={percent} />%</b>}
      </span>
      {!(hideEmptyBar && percent === null) && <span className={`total-person-bar is-${tone || 'both'}${over ? ' is-over' : ''}`} aria-hidden="true">{percent > 0 && <span key={`${rollKey}-${percent}`} style={{ width: `${Math.min(100, percent)}%` }} />}</span>}
      {note ? <span className="total-person-left is-note">{note}</span> : <PersonLeft left={left} />}
    </>
  );
};

export default SpendCard;
