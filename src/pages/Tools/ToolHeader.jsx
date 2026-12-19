import { useNavigate } from 'react-router-dom';
import Icon from '../../components/layout/Icon.jsx';

// 미니앱 안쪽 화면 머리(DESIGN.md 3.19): ‹ 뒤로 + 제목 + 오른쪽 작은 '초기화'
const ToolHeader = ({ title, onBack, backLabel = '미니앱으로 돌아가기', onReset, canReset = true }) => {
  const navigate = useNavigate();
  return (
    <header className="tool-header">
      <button type="button" className="tool-back" onClick={onBack || (() => navigate('/tools'))} aria-label={backLabel}><Icon name="chevronLeft" size={22} strokeWidth={2.2} /></button>
      <h1>{title}</h1>
      {onReset && (
        <button type="button" className="tool-reset" onClick={onReset} disabled={!canReset}>
          <Icon name="reset" size={15} strokeWidth={2.2} />초기화
        </button>
      )}
    </header>
  );
};

export default ToolHeader;
