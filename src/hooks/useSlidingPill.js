import { useEffect, useLayoutEffect, useRef } from 'react';
import { animateSpring, prefersReducedMotion, SPRING } from '../utils/motion.js';

// 고른 탭 뒤의 캡슐 배경이 다른 탭으로 스프링처럼 미끄러져 가게 해요(DESIGN.md 3.12·3.17).
// - target: 캡슐을 깔 요소(컨테이너 안 선택자). padX·padY만큼 캡슐이 더 커요.
// - memory: 컴포넌트가 새로 그려져도(페이지마다 다시 그리는 하단 메뉴) 직전 위치에서 출발하도록 바깥에 둔 객체.
// - 처음 나타날 때·창 크기가 바뀔 때·모션 줄이기면 움직이지 않고 바로 자리 잡아요.
const useSlidingPill = ({ target, padX = 0, padY = 0, memory, deps = [] }) => {
  const containerRef = useRef(null);
  const pillRef = useRef(null);
  const current = useRef(null);
  const stops = useRef([]);

  const measure = () => {
    const box = containerRef.current;
    // target이 여러 요소를 가리키면(아이콘 + 글자) 모두를 감싸는 크기로 깔아요.
    const els = box ? [...box.querySelectorAll(target)] : [];
    const rects = els.map((el) => el.getBoundingClientRect()).filter((r) => r.width);
    if (!rects.length) return null;
    const b = box.getBoundingClientRect();
    const left = Math.min(...rects.map((r) => r.left));
    const top = Math.min(...rects.map((r) => r.top));
    const right = Math.max(...rects.map((r) => r.right));
    const bottom = Math.max(...rects.map((r) => r.bottom));
    return { x: left - b.left - padX, y: top - b.top - padY, w: right - left + padX * 2, h: bottom - top + padY * 2 };
  };
  const apply = (rect) => {
    const pill = pillRef.current;
    if (!pill) return;
    pill.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
    pill.style.width = `${rect.w}px`;
    pill.style.height = `${rect.h}px`;
    current.current = rect;
    if (memory) Object.assign(memory, rect);
  };
  const stop = () => { stops.current.forEach((fn) => fn()); stops.current = []; };

  useLayoutEffect(() => {
    const pill = pillRef.current;
    const to = measure();
    if (!pill) return;
    pill.style.opacity = to ? '' : '0';
    if (!to) return;
    const from = current.current || (memory?.w ? { ...memory } : null);
    stop();
    if (!from || prefersReducedMotion() || (from.x === to.x && from.w === to.w)) { apply(to); return; }
    const rect = { ...from, y: to.y, h: to.h };
    apply(rect);
    stops.current = [
      animateSpring({ from: from.x, to: to.x, ...SPRING.indicator, onUpdate: (v) => { rect.x = v; apply(rect); } }),
      animateSpring({ from: from.w, to: to.w, ...SPRING.indicator, onUpdate: (v) => { rect.w = v; apply(rect); } }),
    ];
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onResize = () => { stop(); const to = measure(); if (to) { pillRef.current.style.opacity = ''; apply(to); } };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); stop(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { containerRef, pillRef };
};

export default useSlidingPill;
