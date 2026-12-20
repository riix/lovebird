import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';

// 미니앱(DESIGN.md 3.19): 홈 화면 앱 아이콘처럼 한 줄 5칸. 아직 안 만든 미니앱은 '준비 중'으로 흐리게.
// 들어올 때마다 아이콘이 왼쪽부터 .06초 간격으로 하나씩 떠올라요(tools.less tool-tile-in).
const tools = [
  { key: 'calculator', icon: 'calculator', name: '계산기', to: '/tools/calculator' },
  { key: 'split', icon: 'split', name: '회비 계산기', to: '/tools/split' },
  { key: 'ladder', icon: 'ladder', name: '사다리타기', to: '/tools/ladder' },
];

const Tools = ({ household, me, partner }) => {
  const navigate = useNavigate();
  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page tools-page">
        <header className="page-header"><div><h1>미니앱</h1></div></header>
        <div className="tools-grid">
          {tools.map((tool, index) => (
            <button type="button" className={`tool-tile is-${tool.key}`} key={tool.key} style={{ '--tile-order': index }} disabled={!tool.to} onClick={() => navigate(tool.to)}>
              <span className="tool-mark"><Icon name={tool.icon} size={30} strokeWidth={1.9} /></span>
              <b>{tool.name}</b>
              {!tool.to && <small>준비 중</small>}
            </button>
          ))}
        </div>
      </div>
    </AppShell>
  );
};

export default Tools;
