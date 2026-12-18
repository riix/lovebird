import Icon from '../layout/Icon.jsx';

// 카테고리 지난달 대비 한 줄(대시보드 '어디에 썼을까요'·카테고리 상세 시트 공용)
const CategoryTrend = ({ result }) => {
  if (result.status === 'no-history') return <p className="category-trend">아직 지난 달 내용이 없어요</p>;
  if (result.status === 'new') return <p className="category-trend">지난달엔 없던 지출이에요</p>;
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
