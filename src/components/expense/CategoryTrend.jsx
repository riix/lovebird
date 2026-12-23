import Icon from '../layout/Icon.jsx';
import { formatCurrency } from '../../utils/currency.js';

// 카테고리 지난달 대비 한 줄(대시보드 '어디에 썼을까요'·카테고리 상세 시트 공용).
// 'diff'는 대시보드에서 '지난달과 비교'를 켰을 때만: '지난달 35,000원 · ↑ 196,700원 (562%)', 자리가 모자라면 두 줄.
const CategoryTrend = ({ result }) => {
  if (result.status === 'no-history') return <p className="category-trend">지난달 기록이 없어요</p>;
  if (result.status === 'new') return <p className="category-trend">지난달엔 없던 지출이에요</p>;
  if (result.status === 'previous') return <p className="category-trend">지난달 한 달 {formatCurrency(result.amount)}원</p>;
  if (result.status === 'diff') {
    const isMore = result.amount > 0;
    return (
      <p className="category-trend is-detail">
        <span>지난달 {formatCurrency(result.before)}원</span>
        {result.amount ? (
          <span className={isMore ? 'is-up' : 'is-down'}>
            <Icon name={isMore ? 'arrowUp' : 'arrowDown'} size={14} strokeWidth={2} />
            <span className="sr-only">지난달보다 {isMore ? '더' : '덜'} 쓴 돈 </span>
            {formatCurrency(Math.abs(result.amount))}원 ({result.percent}%)
          </span>
        ) : <span>이번에도 같아요</span>}
      </p>
    );
  }
  if (result.status === 'same') return <p className="category-trend">지난달과 비슷해요</p>;
  const isUp = result.status === 'up';
  return (
    <p className={`category-trend ${isUp ? 'is-up' : 'is-down'}`}>
      <Icon name={isUp ? 'trendUp' : 'trendDown'} size={14} strokeWidth={2} />
      {result.percent}% {isUp ? '늘었어요' : '줄었어요'}
    </p>
  );
};

export default CategoryTrend;
