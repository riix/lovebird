import { useEffect, useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import useMediaQuery, { SPLIT_UP } from '../../hooks/useMediaQuery.js';
import { isUsingKeyboard } from '../../hooks/useFocusReturn.js';
import { tools } from '../../constants/tools.js';
import { withJosa } from '../../utils/hangul.js';
import { CARD_TITLES, DEFAULT_CARDS, fromColumns, moveItem, readCardLayout, readToolOrder, saveCardLayout, saveToolOrder, toColumns } from '../../utils/screenOrder.js';

const TOOL_NAMES = Object.fromEntries(tools.map((tool) => [tool.key, tool.name]));

// '화면 순서 바꾸기' 시트(DESIGN.md 3.27): 길게 누르기 어려울 때 버튼으로 대시보드 카드와 미니앱을 한 칸씩 옮겨요. 누를 때마다 바로 저장돼요.
const OrderSheet = ({ onClose }) => {
  const isSplit = useMediaQuery(SPLIT_UP);
  const [layout, setLayout] = useState(readCardLayout);
  const [toolOrder, setToolOrder] = useState(() => readToolOrder(tools.map((tool) => tool.key)));
  const [message, setMessage] = useState('');
  const listRef = useRef(null);
  const lastMove = useRef(null);

  // 옮긴 줄은 화면에서 자리가 바뀌며 포커스를 잃어요. 키보드면 누르던 버튼으로 돌려줘요.
  useEffect(() => {
    if (lastMove.current && isUsingKeyboard()) listRef.current?.querySelector(`[data-move="${lastMove.current}"]`)?.focus();
    lastMove.current = null;
  }, [layout, toolOrder]);

  const columns = toColumns(layout, DEFAULT_CARDS.order, isSplit);
  const saveColumns = (next) => {
    const nextLayout = fromColumns(next, layout);
    setLayout(nextLayout);
    saveCardLayout(nextLayout);
  };
  const groups = [
    ...columns.map((ids, column) => ({
      title: isSplit ? `대시보드 ${column ? '오른쪽' : '왼쪽'}` : '대시보드',
      ids,
      names: CARD_TITLES,
      save: (next) => saveColumns(columns.map((items, index) => (index === column ? next : items))),
      side: isSplit ? {
        icon: column ? 'chevronLeft' : 'chevronRight',
        label: column ? '왼쪽으로' : '오른쪽으로',
        // 다른 칸의 같은 높이로. 칸이 바뀌면 버튼 방향도 바뀌어서, 포커스는 옮긴 카드의 반대 방향 버튼으로 가요.
        move: (id, index) => saveColumns(columns.map((items, at) => (at === column ? items.filter((item) => item !== id) : [...items.slice(0, index), id, ...items.slice(index)]))),
      } : null,
    })),
    { title: '미니앱', ids: toolOrder, names: TOOL_NAMES, save: (next) => { setToolOrder(next); saveToolOrder(next); } },
  ];

  const step = (group, index, by) => {
    const to = index + by;
    if (to < 0 || to >= group.ids.length) return; // 끝: 포커스를 잃지 않게 aria-disabled로만 막아요
    const id = group.ids[index];
    lastMove.current = `${id}-${by}`;
    group.save(moveItem(group.ids, index, to));
    setMessage(`${withJosa(group.names[id], '을', '를')} ${to + 1}번째로 옮겼어요.`);
  };

  return (
    <BottomSheet labelledBy="order-sheet-title" onClose={onClose}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="order-sheet-title">화면 순서 바꾸기</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="month-sheet-body" ref={listRef}>
            {groups.map((group) => (
              <section key={group.title} className="order-group">
                <h3>{group.title}</h3>
                <ol>
                  {group.ids.map((id, index) => (
                    <li key={id}>
                      <span>{group.names[id]}</span>
                      {group.side && (
                        <button
                          type="button"
                          data-move={`${id}-side`}
                          aria-label={`${group.names[id]} ${group.side.label}`}
                          onClick={() => {
                            lastMove.current = `${id}-side`;
                            group.side.move(id, index);
                            setMessage(`${withJosa(group.names[id], '을', '를')} ${group.side.label} 옮겼어요.`);
                          }}
                        >
                          <Icon name={group.side.icon} size={18} strokeWidth={2.2} />
                        </button>
                      )}
                      <button type="button" data-move={`${id}--1`} aria-label={`${group.names[id]} 위로`} aria-disabled={index === 0} onClick={() => step(group, index, -1)}><Icon name="arrowUp" size={18} strokeWidth={2.2} /></button>
                      <button type="button" data-move={`${id}-1`} aria-label={`${group.names[id]} 아래로`} aria-disabled={index === group.ids.length - 1} onClick={() => step(group, index, 1)}><Icon name="arrowDown" size={18} strokeWidth={2.2} /></button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
            <span className="sr-only" role="status">{message}</span>
          </div>
        </>
      )}
    </BottomSheet>
  );
};

export default OrderSheet;
