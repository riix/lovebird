import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { hideOnScroll, hideTooltip, onTooltipChange } from '../../utils/tooltip.js';

const GAP = 8; // 요소와 툴팁 사이
const EDGE = 8; // 화면 끝에서 띄우는 거리
const LEAVE_MS = 200; // 옅어지며 사라지는 시간(tooltip.less의 전환보다 짧지 않게)

// 툴팁 한 개를 그리는 곳(DESIGN.md 3.28). 요소 위 가운데에 두고, 위에 자리가 없으면 아래로, 화면 밖으로는 안 나가요.
const TooltipLayer = () => {
  const [current, setCurrent] = useState(null); // { anchor, content, leaving }. leaving이면 옅어지는 중
  const ref = useRef(null);
  useEffect(() => onTooltipChange((next) => setCurrent((shown) => next || (shown && { ...shown, leaving: true }))), []);

  // 누르기·스크롤·키 입력이 시작되면 바로 옅어지기 시작해요. Tab으로 옮겨 가면 새 요소의 포커스가 다시 띄워요.
  useEffect(() => {
    const events = ['pointerdown', 'keydown', 'scroll', 'wheel', 'resize', 'blur'];
    const onEvent = (event) => {
      if (event.type === 'scroll') hideOnScroll();
      else if (event.type !== 'blur' || event.target === window) hideTooltip();
    };
    events.forEach((name) => window.addEventListener(name, onEvent, { capture: true, passive: true }));
    return () => { events.forEach((name) => window.removeEventListener(name, onEvent, { capture: true })); hideTooltip(); };
  }, []);

  useLayoutEffect(() => {
    if (!current) return undefined;
    const { anchor } = current;
    const node = ref.current;
    if (current.leaving) {
      node.classList.remove('is-shown');
      const timer = window.setTimeout(() => setCurrent(null), LEAVE_MS);
      return () => window.clearTimeout(timer);
    }
    const box = anchor.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = node;
    const above = box.top - GAP - height >= EDGE;
    const left = Math.max(EDGE, Math.min(box.left + box.width / 2 - width / 2, document.documentElement.clientWidth - EDGE - width));
    node.style.left = `${Math.round(left)}px`;
    node.style.top = `${Math.round(above ? box.top - GAP - height : box.bottom + GAP)}px`;
    // 요소 쪽에서 살짝 밀려 나오며 나타나요. 사라지던 중에 옆으로 옮기면 그때의 옅기에서 이어져 깜빡이지 않아요.
    node.style.setProperty('--tooltip-shift', above ? '4px' : '-4px');
    node.getBoundingClientRect(); // 처음 모습을 먼저 그려야 전환이 시작돼요
    node.classList.add('is-shown');
    // 화면 읽기: 요소 이름에 이미 있는 말이면 두 번 읽지 않게 연결하지 않아요.
    const described = !anchor.getAttribute('aria-label')?.includes(node.textContent);
    if (described) anchor.setAttribute('aria-describedby', node.id);
    // 보는 중에 요소가 사라지면(달 이동, 목록 갱신) 함께 사라져요.
    const observer = new MutationObserver(() => { if (!anchor.isConnected) hideTooltip(); });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => { observer.disconnect(); if (described) anchor.removeAttribute('aria-describedby'); };
  }, [current]);

  if (!current) return null;
  return createPortal(<div className="tooltip" id="tooltip" role="tooltip" ref={ref}>{current.content}</div>, document.body);
};

export default TooltipLayer;
