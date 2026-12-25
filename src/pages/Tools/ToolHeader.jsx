import { Link, useNavigate } from 'react-router-dom';
import ResetButton from '../../components/common/ResetButton.jsx';
import Icon from '../../components/layout/Icon.jsx';

// 미니앱 안쪽 화면 머리(DESIGN.md 3.19): '미니앱 › 계산기' 경로 제목 + 오른쪽 작은 '초기화'와 닫기(✕). '미니앱'이나 닫기를 누르면 목록으로 돌아가요. onReset이 없으면(미니 경조사 장부) 초기화는 빼요.
const ToolHeader = ({ title, onReset, canReset = true }) => {
  const navigate = useNavigate();
  return (
    <header className="page-header tool-header">
      <div className="tool-path">
        <Link to="/tools" className="tool-path-parent" aria-label="미니앱으로 돌아가기">미니앱</Link>
        <Icon name="chevronRight" size={18} strokeWidth={2.2} />
        <h1>{title}</h1>
      </div>
      <div className="tool-actions">
        {onReset && <ResetButton onClick={onReset} disabled={!canReset} />}
        <button type="button" className="sheet-close" onClick={() => navigate('/tools')} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
      </div>
    </header>
  );
};

export default ToolHeader;
