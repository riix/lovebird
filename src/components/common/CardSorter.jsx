import { Children, useLayoutEffect, useEffect, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import Icon from '../layout/Icon.jsx';
import useLongPressDrag from '../../hooks/useLongPressDrag.js';
import usePinnedColumn from '../../hooks/usePinnedColumn.js';
import { fromColumns, moveItem, toColumns } from '../../utils/screenOrder.js';
import { animateSpring, prefersReducedMotion, SPRING } from '../../utils/motion.js';

const ROW_HEIGHT = 56; // 접힌 카드 한 줄
const ROW_MIN = 36; // 가로로 눕힌 휴대폰처럼 낮은 화면
const ROW_GAP = 12;
const EDGE = 12;
const UNFOLD_MS = 280; // sort-row 전환 시간(sorter.less)과 같아요
const MOVE_START = 8; // 누른 자리에서 이만큼 움직여야 순서를 바꾸기 시작해요

const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
const rectOf = (node) => { const { left, top, width, height } = node.getBoundingClientRect(); return { x: left, y: top, w: width, h: height }; };
const place = (node, { x, y, w, h }) => {
  if (!node) return;
  node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  node.style.width = `${w}px`;
  node.style.height = `${h}px`;
};

// 카드 한 칸. id로 순서를 정하고, title은 접혔을 때 보이는 이름이에요.
export const SortCard = ({ children }) => children;

// 길게 눌러 순서를 바꾸는 카드 묶음(DESIGN.md 3.27). 자식은 <SortCard id title>.
// .5초 누르고 있으면 카드들이 제목 한 줄로 접히고(화면 위에 따로 그린 줄), 끌어 놓으면 그 순서로 다시 펼쳐져요.
// 진짜 카드는 그동안 제자리에 투명하게 남아 있어서 누르던 손가락과 스크롤 위치가 끊기지 않아요.
// 키보드: 카드 안에 포커스가 있을 때 Shift+↑↓(두 칸 화면은 ←→로 옆 칸).
const CardSorter = ({ header, layout, onLayoutChange, isSplit, children }) => {
  const cards = Children.toArray(children).map((child) => child.props);
  const titleOf = (id) => cards.find((card) => card.id === id)?.title;
  const columns = toColumns(layout, cards.map((card) => card.id), isSplit);

  const root = useRef(null);
  const mainColumn = useRef(null);
  const { sync: syncPin, isPinned } = usePinnedColumn(mainColumn, isSplit);
  const rows = useRef({});
  const drag = useRef(null);
  const timer = useRef(0);
  const [sorting, setSorting] = useState(null); // { ids, dragging, dropping }
  const [message, setMessage] = useState('');

  const slotOf = (id) => root.current?.querySelector(`[data-sort-id='${id}']`);
  const isShown = (id) => Boolean(slotOf(id)?.offsetHeight);

  // 접힌 줄 자리: 누른 카드의 줄이 손가락 밑에 오게 묶음을 두되, 제목과 하단 메뉴 사이를 벗어나지 않게.
  const measure = (ids, id, point) => {
    const nav = document.querySelector('.mobile-nav')?.getBoundingClientRect();
    const bottom = (nav?.height ? nav.top : window.innerHeight) - EDGE;
    const headerBottom = root.current.querySelector('.page-header')?.getBoundingClientRect().bottom ?? 0;
    const count = Math.max(...ids.map((column) => column.length)) + (ids.length > 1 ? 1 : 0);
    const tall = (height) => count * (height + ROW_GAP) - ROW_GAP;
    let top = Math.max(EDGE, headerBottom + EDGE);
    if (bottom - top < tall(ROW_HEIGHT)) top = EDGE;
    const height = clamp(Math.floor((bottom - top + ROW_GAP) / count) - ROW_GAP, ROW_MIN, ROW_HEIGHT);
    const index = ids.find((column) => column.includes(id)).indexOf(id);
    const wanted = point.y - index * (height + ROW_GAP) - height / 2;
    return {
      height,
      top: clamp(wanted, top, Math.max(top, bottom - tall(height))),
      lanes: [...root.current.querySelectorAll('.split-main, .split-side')].slice(0, ids.length).map(rectOf),
    };
  };
  const rowRect = (column, index) => {
    const { lanes, top, height } = drag.current.frame;
    return { x: lanes[column].x, y: top + index * (height + ROW_GAP), w: lanes[column].w, h: height };
  };
  const placeOthers = () => {
    const { ids, id } = drag.current;
    ids.forEach((column, c) => column.forEach((item, i) => { if (item !== id) place(rows.current[item], rowRect(c, i)); }));
  };
  // 끄는 줄은 손가락에 1:1로. 처음엔 카드 크기에서 줄 크기로 줄어들며 손가락 밑으로 모여요(fold 1→0).
  const placeDragged = () => {
    const { id, from, point, frame, fold, grabX, lane } = drag.current;
    const row = { x: point.x - grabX * frame.lanes[lane].w, y: point.y - frame.height / 2, w: frame.lanes[lane].w, h: frame.height };
    const mix = (key) => row[key] + (from[key] - row[key]) * fold;
    place(rows.current[id], { x: mix('x'), y: mix('y'), w: mix('w'), h: mix('h') });
  };

  useLongPressDrag(root, {
    onStart: (id, point) => {
      if (sorting) return false;
      const ids = columns.map((column) => column.filter(isShown));
      if (ids.flat().length < 2) return false;
      const lane = ids.findIndex((column) => column.includes(id));
      const frame = measure(ids, id, point);
      const from = rectOf(slotOf(id));
      drag.current = { id, ids, first: ids, start: point, point, frame, from, lane, grabX: clamp((point.x - frame.lanes[lane].x) / frame.lanes[lane].w, 0, 1), fold: 1, moved: false };
      flushSync(() => setSorting({ ids: ids.flat(), dragging: id, dropping: false }));
      return true;
    },
    onMove: (point) => {
      const current = drag.current;
      if (!current) return;
      current.point = point;
      placeDragged();
      if (!current.moved && Math.hypot(point.x - current.start.x, point.y - current.start.y) < MOVE_START) return;
      current.moved = true;
      const { frame, id } = current;
      const lane = frame.lanes.length > 1 && point.x > (frame.lanes[0].x + frame.lanes[0].w + frame.lanes[1].x) / 2 ? 1 : 0;
      const rest = current.ids.map((column) => column.filter((item) => item !== id));
      const index = clamp(Math.round((point.y - frame.height / 2 - frame.top) / (frame.height + ROW_GAP)), 0, rest[lane].length);
      if (current.ids[lane][index] === id) return;
      rest[lane].splice(index, 0, id);
      current.ids = rest;
      placeOthers();
    },
    onEnd: () => drop(drag.current?.ids),
    onCancel: () => drop(drag.current?.first),
  });

  // 놓기: 새 순서로 카드를 다시 그리고(아직 투명), 줄들이 각 카드 자리로 펼쳐지며 카드로 바뀌어요.
  const drop = (ids) => {
    const current = drag.current;
    if (!current) return;
    current.stopFold?.();
    const { id } = current;
    const changed = ids.some((column, c) => column.join() !== current.first[c].join());
    const rowTop = current.ids.reduce((top, column, c) => (column.includes(id) ? rowRect(c, column.indexOf(id)).y : top), 0);
    flushSync(() => {
      if (changed) commit(ids, id);
      setSorting((value) => ({ ...value, dropping: true }));
    });
    // 순서가 바뀌었으면 옮긴 카드가 놓은 자리 근처에서 펼쳐지게 스크롤을 맞춰요. 그대로면 보던 자리 그대로.
    // 붙어 있는 왼쪽 칸에 놓았고 이미 보이면 스크롤하지 않아요(왼쪽은 그대로고 오른쪽 칸만 튀어서).
    if (changed) {
      syncPin();
      const slot = slotOf(id);
      const { top, bottom } = slot.getBoundingClientRect();
      const stays = mainColumn.current.contains(slot) && isPinned() && bottom > 0 && top < window.innerHeight;
      if (!stays) window.scrollBy({ top: top - rowTop, behavior: 'instant' });
    }
    current.ids.flat().forEach((item) => { const slot = slotOf(item); if (slot) place(rows.current[item], rectOf(slot)); });
    drag.current = null;
    timer.current = window.setTimeout(() => setSorting(null), prefersReducedMotion() ? 0 : UNFOLD_MS);
  };

  const commit = (ids, id) => {
    onLayoutChange(fromColumns(ids, layout));
    const column = ids.find((items) => items.includes(id));
    const side = ids.length > 1 ? (column === ids[0] ? '왼쪽 ' : '오른쪽 ') : '';
    setMessage(`${titleOf(id)}, ${side}${column.length}개 중 ${column.indexOf(id) + 1}번째로 옮겼어요`);
  };

  // 접기: 줄을 카드 자리에 먼저 놓고, 다음 순간 제목 한 줄 자리로 모아요.
  const folding = Boolean(sorting) && !sorting.dropping;
  useLayoutEffect(() => {
    if (!folding || !drag.current) return undefined;
    const current = drag.current;
    current.ids.flat().forEach((id) => place(rows.current[id], rectOf(slotOf(id))));
    rows.current[current.id]?.getBoundingClientRect(); // 시작 자리를 먼저 확정
    placeOthers();
    if (prefersReducedMotion()) { current.fold = 0; placeDragged(); return undefined; }
    current.stopFold = animateSpring({
      from: 100, to: 0, ...SPRING.default,
      onUpdate: (value) => { current.fold = value / 100; if (drag.current === current) placeDragged(); },
    });
    return () => current.stopFold?.();
  }, [folding]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onKeyDown = (event) => {
    if (!event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || sorting) return;
    const slot = event.target.closest?.('[data-sort-id]');
    // 시트처럼 카드 밖(포털)에 뜬 것과 입력 칸은 그대로 둬요.
    if (!slot || !root.current.contains(slot) || event.target.matches('input, textarea, select')) return;
    const id = slot.dataset.sortId;
    const ids = columns.map((column) => column.filter(isShown));
    const lane = ids.findIndex((column) => column.includes(id));
    const index = ids[lane].indexOf(id);
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    const side = ids.length > 1 ? { ArrowLeft: 0, ArrowRight: 1 }[event.key] : undefined;
    let next = null;
    if (step && ids[lane][index + step]) next = ids.map((column, c) => (c === lane ? moveItem(column, index, index + step) : column));
    if (side !== undefined && side !== lane) {
      next = ids.map((column) => column.filter((item) => item !== id));
      next[side].splice(index, 0, id);
    }
    if (step || side !== undefined) event.preventDefault();
    if (!next) return;
    const focused = event.target;
    flushSync(() => commit(next, id));
    const moved = slotOf(id);
    (moved.contains(focused) ? focused : moved.querySelector('a[href], button:not(:disabled)'))?.focus({ preventScroll: true });
    moved.scrollIntoView({ block: 'nearest' });
  };

  const renderColumn = (ids) => ids.map((id) => (
    <div key={id} className="sort-card" data-sort-id={id} aria-keyshortcuts={isSplit ? 'Shift+ArrowUp Shift+ArrowDown Shift+ArrowLeft Shift+ArrowRight' : 'Shift+ArrowUp Shift+ArrowDown'}>
      {cards.find((card) => card.id === id).children}
    </div>
  ));

  return (
    <div className={`dashboard is-split${folding ? ' is-folded' : ''}`} ref={root} onKeyDown={onKeyDown}>
      {/* PC(넓은 화면)에서만 두 칸. 한 칸 화면에선 모든 카드가 왼쪽 묶음에 차례로 들어가요. */}
      <div className="split-main" ref={mainColumn}>{header}{renderColumn(columns[0])}</div>
      {isSplit && <div className="split-side">{renderColumn(columns[1])}</div>}
      <span className="sr-only" role="status">{message}</span>
      {sorting && createPortal(
        <div className={`sort-rows${sorting.dropping ? ' is-dropping' : ''}`} aria-hidden="true">
          {sorting.ids.map((id) => (
            <div key={id} ref={(node) => { rows.current[id] = node; }} className={`sort-row${id === sorting.dragging ? ' is-dragging' : ''}`}>
              <b>{titleOf(id)}</b><Icon name="grip" size={20} strokeWidth={2} />
            </div>
          ))}
        </div>,
        document.body,
      )}
    </div>
  );
};

export default CardSorter;
