import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import useTileSort from '../../hooks/useTileSort.js';
import { readToolOrder, saveToolOrder } from '../../utils/screenOrder.js';

// 미니앱(DESIGN.md 3.19): 홈 화면 앱 아이콘처럼 한 줄 4칸. 아직 안 만든 미니앱은 '준비 중'으로 흐리게.
// 들어올 때마다 아이콘이 왼쪽부터 .06초 간격으로 하나씩 떠올라요(tools.less tool-tile-in).
// 길게 눌러 끌면 순서를 바꿔요(DESIGN.md 3.27). 새 미니앱은 맨 뒤에 붙어요.
const tools = [
  { key: 'calculator', icon: 'calculator', name: '계산기', to: '/tools/calculator' },
  { key: 'split', icon: 'split', name: '회비 계산기', to: '/tools/split' },
  { key: 'ladder', icon: 'ladder', name: '사다리타기', to: '/tools/ladder' },
];

const Tools = ({ household, me, partner }) => {
  const navigate = useNavigate();
  const [order, setOrder] = useState(() => readToolOrder(tools.map((tool) => tool.key)));
  const sort = useTileSort({ order, onChange: (next) => { setOrder(next); saveToolOrder(next); } });
  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page tools-page">
        <header className="page-header"><h1>미니앱</h1></header>
        <div className={`tools-grid${sort.gridClass}`} ref={sort.gridRef} onKeyDown={sort.onKeyDown}>
          {order.map((key) => tools.find((tool) => tool.key === key)).map((tool, index) => (
            <button type="button" className={`tool-tile is-${tool.key}${sort.tileClass(tool.key)}`} key={tool.key} data-sort-id={tool.key} aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown" style={{ '--tile-order': index }} disabled={!tool.to} onClick={() => navigate(tool.to)}>
              <span className="tool-mark"><Icon name={tool.icon} size={30} strokeWidth={1.9} /></span>
              <b>{tool.name}</b>
              {!tool.to && <small>준비 중</small>}
            </button>
          ))}
        </div>
        <span className="sr-only" role="status">{sort.message}</span>
      </div>
    </AppShell>
  );
};

export default Tools;
