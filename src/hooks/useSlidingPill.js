import { useEffect, useLayoutEffect, useRef } from 'react';
import { animateSpring, prefersReducedMotion, SPRING } from '../utils/motion.js';

// 고른 탭 뒤의 캡슐 배경이 다른 탭으로 쫀득하게(늘어났다 줄며) 옮겨 가게 해요(DESIGN.md 3.12·3.17).
// - target: 캡슐을 깔 요소(컨테이너 안 선택자). padX·padY만큼 캡슐이 더 커요.
// - memory: 컴포넌트가 새로 그려져도(페이지마다 다시 그리는 하단 메뉴) 직전 위치에서 출발하도록 바깥에 둔 객체.
// - 처음 나타날 때·창 크기가 바뀔 때는 바로 자리 잡고, 모션 줄이기면 새 자리에서 페이드로 나타나요.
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
  // rect = 지금 그릴 모양, rest = 납작함을 뺀 모양(중간에 끊기면 여기서 다시 출발).
  const apply = (rect, rest = rect) => {
    const pill = pillRef.current;
    if (!pill) return;
    pill.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
    pill.style.width = `${rect.w}px`;
    pill.style.height = `${rect.h}px`;
    current.current = { ...rect, rest: { ...rest } };
    if (memory) Object.assign(memory, rest);
  };
  const stop = () => { stops.current.forEach((fn) => fn()); stops.current = []; };

  useLayoutEffect(() => {
    const pill = pillRef.current;
    const to = measure();
    if (!pill) return;
    pill.style.opacity = to ? '' : '0';
    if (!to) return;
    const from = current.current ? { ...current.current.rest } : (memory?.w ? { ...memory } : null);
    stop();
    if (!from || (from.x === to.x && from.w === to.w)) { apply(to); return; }
    if (prefersReducedMotion()) {
      // 모션 줄이기: 미끄러지지 않고 새 자리에서 .2초 페이드로 나타나요.
      apply(to);
      pill.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' });
      return;
    }
    // 쫀득한 이동: 왼쪽·오른쪽 끝을 따로 스프링으로 움직여요. 가는 쪽 끝(앞)은 빠르게, 반대쪽(뒤)은 늦게.
    // 그래서 처음엔 쭉 늘어났다가 뒤쪽이 따라오며 줄어들고, 앞쪽이 살짝 넘었다 돌아와요.
    // 늘어난 만큼 높이를 조금 줄여(부피 유지) 납작해지고, 도착하면 원래 높이로 돌아와요.
    const goingRight = to.x + to.w / 2 > from.x + from.w / 2;
    const edges = { l: from.x, r: from.x + from.w };
    const fromC = from.x + from.w / 2;
    const toC = to.x + to.w / 2;
    const draw = () => {
      const w = Math.max(4, edges.r - edges.l);
      const c = edges.l + w / 2;
      const p = Math.min(1, Math.max(0, (c - fromC) / ((toC - fromC) || 1)));
      const restW = from.w + (to.w - from.w) * p;
      const stretch = Math.min(0.16, Math.max(-0.06, ((w - restW) / restW) * 0.25));
      const restH = from.h + (to.h - from.h) * p;
      const restY = from.y + (to.y - from.y) * p;
      const h = restH * (1 - stretch);
      apply({ x: edges.l, y: restY + (restH - h) / 2, w, h }, { x: edges.l, y: restY, w, h: restH });
    };
    let done = 0;
    const finish = () => { done += 1; if (done === 2) apply(to); };
    const lead = goingRight ? 'r' : 'l';
    const spring = (side) => animateSpring({
      from: edges[side],
      to: side === 'l' ? to.x : to.x + to.w,
      ...(side === lead ? SPRING.indicatorLead : SPRING.indicatorTrail),
      onUpdate: (v) => { edges[side] = v; draw(); },
      onComplete: finish,
    });
    draw();
    stops.current = [spring('l'), spring('r')];
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onResize = () => { stop(); const to = measure(); if (to) { pillRef.current.style.opacity = ''; apply(to); } };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize); stop(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return { containerRef, pillRef };
};

export default useSlidingPill;
