import { useEffect, useRef } from 'react';
import useMediaQuery from './useMediaQuery.js';

export const TOUCH_DEVICE = '(pointer: coarse)'; // 글자 선택을 막는 CSS(expense.less)와 같은 조건

const HOLD_MS = 500; // 순서 바꾸기(useLongPressDrag)와 같은 시간
const SLOP = 10; // 이만큼 움직이면 스크롤로 봐요
const IGNORE = 'button, a, .recurring-popover'; // 카테고리 아이콘·수정·지우기·↻ 위에서는 복사하지 않아요

// 꾹 눌렀다 떼면 복사(DESIGN.md 3.30, 휴대폰·태블릿만). 돌려준 함수로 줄마다 {...holdToCopy(() => 할 일)}을 붙여요.
// 누르는 중 표시는 data-held로 해요. className을 바꾸면 등장 효과의 is-inview가 지워져요.
// data-hold-copy가 붙은 줄은 순서 바꾸기가 손가락 길게 누르기를 양보해요.
const useHoldToCopy = (enabled) => {
  const isTouch = useMediaQuery(TOUCH_DEVICE);
  const press = useRef(null); // { node, x, y, timer, held }

  const clear = () => {
    if (!press.current) return;
    window.clearTimeout(press.current.timer);
    delete press.current.node.dataset.held;
    press.current = null;
  };
  useEffect(() => clear, []);

  if (!enabled || !isTouch) return () => null;
  return (onRelease) => ({
    'data-hold-copy': '',
    onTouchStart: (event) => {
      clear();
      if (event.touches.length > 1 || event.target.closest(IGNORE)) return;
      const { clientX: x, clientY: y } = event.touches[0];
      const current = { node: event.currentTarget, x, y, held: false };
      current.timer = window.setTimeout(() => {
        current.held = true;
        current.node.dataset.held = '';
        navigator.vibrate?.(10);
      }, HOLD_MS);
      press.current = current;
    },
    onTouchMove: (event) => {
      const { clientX, clientY } = event.touches[0];
      if (press.current && Math.hypot(clientX - press.current.x, clientY - press.current.y) > SLOP) clear();
    },
    onTouchEnd: (event) => {
      const held = press.current?.held;
      clear();
      if (!held) return;
      if (event.cancelable) event.preventDefault(); // 손을 뗀 뒤 따라오는 클릭 막기
      onRelease();
    },
    onTouchCancel: clear,
    onContextMenu: (event) => event.preventDefault(), // 안드로이드의 길게 누르기 메뉴
  });
};

export default useHoldToCopy;
