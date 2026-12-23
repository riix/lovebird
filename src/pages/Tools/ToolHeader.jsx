import { Link } from 'react-router-dom';
import Icon from '../../components/layout/Icon.jsx';

// 미니앱 안쪽 화면 머리(DESIGN.md 3.19): '미니앱 › 계산기' 경로 제목 + 오른쪽 작은 '초기화'. '미니앱'을 누르면 목록으로 돌아가요.
const ToolHeader = ({ title, onReset, canReset = true }) => (
  <header className="page-header tool-header">
    <div className="tool-path">
      <Link to="/tools" className="tool-path-parent" aria-label="미니앱으로 돌아가기">미니앱</Link>
      <Icon name="chevronRight" size={18} strokeWidth={2.2} />
      <h1>{title}</h1>
    </div>
    {onReset && (
      <button type="button" className="tool-reset" onClick={onReset} disabled={!canReset}>
        <Icon name="reset" size={15} strokeWidth={2.2} />초기화
      </button>
    )}
  </header>
);

export default ToolHeader;
