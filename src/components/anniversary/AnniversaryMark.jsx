import Icon from '../layout/Icon.jsx';

// 종류별 선 아이콘 이름(목록 머리말의 기념일 이름 앞에도 같은 아이콘을 써요)
const ICONS = { birthday: 'cake', wedding: 'heart', memorial: 'candle', other: 'star', 'holiday-lunar': 'moon', 'holiday-couple': 'heart', holiday: 'star' };
export const getAnniversaryIcon = (kind) => ICONS[kind] || 'star';

// 기념일 종류 표시(옅은 바탕 + 선 아이콘: 가족 기념일은 보라, 매년 챙기는 날은 빨강). size: 바탕 크기(px)
const AnniversaryMark = ({ kind, size = 40 }) => (
  <span className={`anniversary-mark${kind.startsWith('holiday') ? ' is-holiday' : ''}`} style={{ width: size, height: size, flexBasis: size }} aria-hidden="true">
    <Icon name={getAnniversaryIcon(kind)} size={Math.round(size * 0.5)} strokeWidth={1.8} />
  </span>
);

export default AnniversaryMark;
