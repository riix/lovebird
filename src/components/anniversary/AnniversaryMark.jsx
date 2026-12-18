import Icon from '../layout/Icon.jsx';

const ICONS = { birthday: 'cake', wedding: 'heart', memorial: 'candle', other: 'star', holiday: 'moon' };

// 기념일 종류 표시(옅은 보라 바탕 + 선 아이콘). size: 바탕 크기(px)
const AnniversaryMark = ({ kind, size = 40 }) => (
  <span className="anniversary-mark" style={{ width: size, height: size, flexBasis: size }} aria-hidden="true">
    <Icon name={ICONS[kind] || 'star'} size={Math.round(size * 0.5)} strokeWidth={1.8} />
  </span>
);

export default AnniversaryMark;
