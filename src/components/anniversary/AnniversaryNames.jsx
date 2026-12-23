import { Fragment } from 'react';

// 날짜 옆 기념일 이름(' · 엄마 생신, 크리스마스'): 가족 기념일은 보라, 매년 챙기는 날은 빨강.
const AnniversaryNames = ({ items = [], className = '' }) => (items.length > 0 ? (
  <span className={`anniversary-names ${className}`}>
    {items.map((item, index) => (
      <Fragment key={item.name}>
        {index > 0 ? ', ' : ' · '}
        <span className={item.holiday ? 'is-holiday' : undefined}>{item.name}</span>
      </Fragment>
    ))}
  </span>
) : null);

export default AnniversaryNames;
