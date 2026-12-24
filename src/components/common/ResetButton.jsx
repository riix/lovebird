import Icon from '../layout/Icon.jsx';

// 공용 '↺ 초기화'(DESIGN.md 3.19): 미니앱 머리·지출 내역 필터. 자리는 놓는 쪽에서 정해요.
const ResetButton = ({ onClick, disabled = false }) => (
  <button type="button" className="reset-button" onClick={onClick} disabled={disabled} aria-label="초기화">
    <Icon name="reset" size={15} strokeWidth={2.2} /><span>초기화</span>
  </button>
);

export default ResetButton;
