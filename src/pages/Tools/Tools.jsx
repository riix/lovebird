import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';

// 도구(DESIGN.md 3.19): 2칸 타일, 아이콘을 크게. 아직 안 만든 도구는 '준비 중'으로 흐리게.
const tools = [
  { key: 'calculator', icon: 'calculator', name: '계산기', to: '/tools/calculator' },
  { key: 'split', icon: 'split', name: '회비 계산기' },
  { key: 'ladder', icon: 'ladder', name: '사다리타기' },
];

const Tools = ({ household, me, partner }) => {
  const navigate = useNavigate();
  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page tools-page">
        <header className="page-header"><div><h1>도구</h1></div></header>
        <div className="tools-grid">
          {tools.map((tool) => (
            <button type="button" className={`tool-tile is-${tool.key}`} key={tool.key} disabled={!tool.to} onClick={() => navigate(tool.to)}>
              <span className="tool-mark"><Icon name={tool.icon} size={44} strokeWidth={1.8} /></span>
              <b>{tool.name}</b>
              {!tool.to && <small>준비 중</small>}
            </button>
          ))}
          <div className="tool-tile is-soon">곧 더 생겨요</div>
        </div>
      </div>
    </AppShell>
  );
};

export default Tools;
