import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import useLongPressDrag from './useLongPressDrag.js';
import { moveItem } from '../utils/screenOrder.js';
import { prefersReducedMotion } from '../utils/motion.js';

const SETTLE_MS = 220;

// 미니앱 아이콘처럼 같은 크기 칸으로 된 격자를 길게 눌러 끌어 정렬해요(DESIGN.md 3.27).
// 칸 안 요소는 data-sort-id를 가져야 해요. 키보드는 Shift+방향키(위·아래는 한 줄 칸 수만큼).
const useTileSort = ({ order, onChange }) => {
  const gridRef = useRef(null);
  const drag = useRef(null);
  const timer = useRef(0);
  const [phase, setPhase] = useState('idle'); // idle | following(손가락 따라옴) | settling(놓은 자리로)
  const [lifted, setLifted] = useState(null);
  const [settled, setSettled] = useState(false); // 한 번이라도 옮겼는지(등장 효과를 다시 하지 않게)
  const [message, setMessage] = useState('');

  const nodes = () => [...gridRef.current.querySelectorAll('[data-sort-id]')];
  const announce = (node, index) => setMessage(`${node.getAttribute('aria-label') || node.textContent}, ${order.length}개 중 ${index + 1}번째로 옮겼어요`);

  const settle = (to) => {
    const current = drag.current;
    if (!current) return;
    drag.current = null;
    const { from, tiles, slots } = current;
    shift(current, to);
    setPhase('settling');
    tiles[from].style.translate = `${slots[to].x - slots[from].x}px ${slots[to].y - slots[from].y}px`;
    timer.current = window.setTimeout(() => {
      flushSync(() => {
        if (to !== from) { onChange(moveItem(order, from, to)); announce(tiles[from], to); }
        setPhase('idle');
        setLifted(null);
      });
      tiles.forEach((tile) => { tile.style.translate = ''; });
    }, prefersReducedMotion() ? 0 : SETTLE_MS);
  };
  // 들린 아이콘이 to 칸에 있을 때 나머지 아이콘이 비켜날 자리
  const shift = ({ from, tiles, slots }, to) => {
    moveItem(tiles.map((_, index) => index), from, to).forEach((tile, slot) => {
      if (tile !== from) tiles[tile].style.translate = tile === slot ? '' : `${slots[slot].x - slots[tile].x}px ${slots[slot].y - slots[tile].y}px`;
    });
  };

  useLongPressDrag(gridRef, {
    onStart: (id, point) => {
      if (phase !== 'idle' || order.length < 2) return false;
      const tiles = nodes();
      const slots = tiles.map((tile) => { const rect = tile.getBoundingClientRect(); return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }; });
      const from = order.indexOf(id);
      drag.current = { from, to: from, tiles, slots, start: point };
      setSettled(true);
      setLifted(id);
      setPhase('following');
      return true;
    },
    onMove: (point) => {
      const current = drag.current;
      if (!current) return;
      const { from, tiles, slots, start } = current;
      const dx = point.x - start.x;
      const dy = point.y - start.y;
      tiles[from].style.translate = `${dx}px ${dy}px`;
      const distances = slots.map((slot) => Math.hypot(slots[from].x + dx - slot.x, slots[from].y + dy - slot.y));
      const to = distances.indexOf(Math.min(...distances));
      if (to === current.to) return;
      current.to = to;
      shift(current, to);
    },
    onEnd: () => settle(drag.current?.to),
    onCancel: () => settle(drag.current?.from),
  });
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const onKeyDown = (event) => {
    const node = event.target.closest?.('[data-sort-id]');
    if (!event.shiftKey || event.altKey || event.ctrlKey || event.metaKey || !node || phase !== 'idle') return;
    const perRow = getComputedStyle(gridRef.current).gridTemplateColumns.split(' ').length;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -perRow, ArrowDown: perRow }[event.key];
    if (!step) return;
    event.preventDefault();
    const from = order.indexOf(node.dataset.sortId);
    const to = from + step;
    if (to < 0 || to >= order.length) return;
    flushSync(() => { setSettled(true); onChange(moveItem(order, from, to)); announce(node, to); });
    node.focus();
  };

  return {
    gridRef,
    onKeyDown,
    message,
    gridClass: `${settled ? ' is-settled' : ''}${phase !== 'idle' ? ' is-sorting' : ''}`,
    tileClass: (id) => (id === lifted ? ` is-lifted${phase === 'following' ? ' is-following' : ''}` : ''),
  };
};

export default useTileSort;
