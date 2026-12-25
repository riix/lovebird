import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import useTileSort from '../../hooks/useTileSort.js';
import { toolGroups, tools } from '../../constants/tools.js';
import { readToolOrder, saveToolOrder } from '../../utils/screenOrder.js';

const SORT_KEYS = 'Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown';
const findTool = (key) => tools.find((tool) => tool.key === key);

// 묶음 하나: 제목(카드 밖) + 아이콘 카드. 길게 눌러 끌면 이 묶음 안에서만 순서를 바꿔요(DESIGN.md 3.27).
// startIndex: 위 묶음의 아이콘 다음부터 이어서 떠오르게 하는 등장 순번
const ToolGroup = ({ group, order, startIndex, onChange }) => {
  const navigate = useNavigate();
  const sort = useTileSort({ order, onChange });
  const titleId = `tools-${group.key}`;
  return (
    <section className="settings-section" aria-labelledby={titleId}>
      <div className="settings-title"><h2 id={titleId}>{group.name}</h2></div>
      <div className={`tools-grid${sort.gridClass}`} ref={sort.gridRef} onKeyDown={sort.onKeyDown}>
        {order.map(findTool).map((tool, index) => (
          <button type="button" className={`tool-tile is-${tool.key}${sort.tileClass(tool.key)}`} key={tool.key} data-sort-id={tool.key} aria-keyshortcuts={order.length > 1 ? SORT_KEYS : undefined} style={{ '--tile-order': startIndex + index }} disabled={!tool.to} onClick={() => navigate(tool.to)}>
            <span className="tool-mark"><Icon name={tool.icon} size={30} strokeWidth={1.9} /></span>
            <b>{tool.name}</b>
            {!tool.to && <small>준비 중</small>}
          </button>
        ))}
      </div>
      <span className="sr-only" role="status">{sort.message}</span>
    </section>
  );
};

// 미니앱(DESIGN.md 3.19): 홈 화면 앱 아이콘처럼 한 줄 4칸, '추가 기능'과 '도구' 두 묶음. 아직 안 만든 미니앱은 '준비 중'으로 흐리게.
// 들어올 때마다 아이콘이 위 묶음의 왼쪽부터 .06초 간격으로 하나씩 떠올라요(tools.less tool-tile-in).
// 순서는 묶음을 이어 붙인 한 줄로 저장해서, 묶음이 없을 때 저장한 순서도 그대로 읽어요. 새 미니앱은 묶음 맨 뒤에 붙어요.
const Tools = ({ household, me, partner }) => {
  const [order, setOrder] = useState(() => readToolOrder(tools.map((tool) => tool.key)));
  const groups = toolGroups.map((group) => ({ group, keys: order.filter((key) => findTool(key).group === group.key) }));
  const changeGroup = (groupKey, next) => {
    const merged = groups.flatMap(({ group, keys }) => (group.key === groupKey ? next : keys));
    setOrder(merged);
    saveToolOrder(merged);
  };
  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page tools-page">
        <header className="page-header"><h1>미니앱</h1></header>
        {groups.map(({ group, keys }, index) => (
          <ToolGroup key={group.key} group={group} order={keys} startIndex={groups.slice(0, index).flatMap((item) => item.keys).length} onChange={(next) => changeGroup(group.key, next)} />
        ))}
      </div>
    </AppShell>
  );
};

export default Tools;
