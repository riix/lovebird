import { Fragment } from 'react';
import Icon from '../layout/Icon.jsx';
import { getAnniversaryIcon } from './AnniversaryMark.jsx';

// 날짜 옆 기념일 이름(' · 엄마 생신, 크리스마스'): 가족 기념일은 보라, 매년 챙기는 날은 빨강.
// withIcons: 이름 앞에 종류 아이콘(날짜별 지출 목록 머리말).
const AnniversaryNames = ({ items = [], className = '', withIcons = false }) => (items.length > 0 ? (
  <span className={`anniversary-names ${className}`}>
    {items.map((item, index) => (
      <Fragment key={item.name}>
        {index > 0 ? ', ' : ' · '}
        <span className={`anniversary-name${item.holiday ? ' is-holiday' : ''}`}>{withIcons && <Icon name={getAnniversaryIcon(item.kind)} size={14} strokeWidth={1.8} />}{item.name}</span>
      </Fragment>
    ))}
  </span>
) : null);

export default AnniversaryNames;
