import { prefersReducedMotion } from './motion.js';

// PC 마우스 휠로 페이지를 굴릴 때 미끄러지듯 움직이기.
// 휠 한 칸마다 '갈 곳'을 옮기고, 화면은 튕김 없는 스프링으로 따라가요(천천히 출발 → 빨라짐 → 부드럽게 멈춤).
// 터치·터치패드·시트 안 스크롤·확대(Ctrl)·가로 굴리기(Shift)·모션 줄이기는 건드리지 않고 브라우저에 맡겨요.
const RESPONSE = 0.45; // 따라가는 빠르기(초). 크면 더 미끄럽고, 작으면 손에 더 붙어요.
const STREAK_MS = 140; // 이 안에 이어 굴리면 '빠르게 굴리는 중'
const GAIN_STEP = 0.12; // 이어 굴릴 때마다 한 칸 거리를 이만큼씩 늘려요
const GAIN_MAX = 1.8;
const TOUCHPAD_MS = 400; // 터치패드로 본 뒤 이만큼 조용해야 다시 마우스인지 살펴요
const LINE_PX = 100 / 3; // Firefox는 '3줄'로 알려줘요

const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)');

// value가 unit의 1배, 2배…인지(소수점 오차는 봐줘요)
const isMultiple = (value, unit) => {
  const count = Math.abs(value) / unit;
  return count > 0.98 && Math.abs(count - Math.round(count)) < 0.02;
};
// 마우스 휠은 한 칸이 wheelDelta 120 또는 100px 단위로 와요(화면 배율·확대에 따라 나뉘어 와서 배율을 곱해 봐요).
// 터치패드는 잘게 나뉘어 오거나, 맥에서는 늘 움직인 거리의 3배로 와요.
const isMouseNotch = (event) => {
  if (event.deltaMode === 1) return true;
  if (event.deltaMode !== 0 || event.deltaX !== 0) return false;
  const ticks = event.wheelDeltaY;
  if (!ticks || ticks === -3 * event.deltaY) return false;
  const scale = window.devicePixelRatio || 1;
  return isMultiple(ticks, 120) || isMultiple(ticks * scale, 120) || isMultiple(event.deltaY * scale, 100);
};

// 시트·사이드바처럼 스스로 위아래로 스크롤되는 칸 위에 있는지
const inScrollBox = (target) => {
  for (let node = target instanceof Element ? target : null; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return true;
  }
  return false;
};

// 멈추고 정리하는 함수를 돌려줘요.
export const startWheelGlide = () => {
  let frame = 0;
  let position = 0;
  let target = 0;
  let velocity = 0;
  let last = 0;
  let shown = 0; // 우리가 마지막으로 옮겨 둔 스크롤 위치
  let streak = 0;
  let lastNotch = -Infinity;
  let lastTouchpad = -Infinity;

  const stop = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    velocity = 0;
    streak = 0;
  };
  const limit = () => document.documentElement.scrollHeight - document.documentElement.clientHeight;
  const show = (value) => {
    window.scrollTo({ top: value, behavior: 'instant' });
    shown = window.scrollY;
  };

  const step = (now) => {
    // 화면 이동·시트 열기·키보드·스크롤 막대가 위치를 바꿨으면 그쪽에 양보해요.
    if (Math.abs(window.scrollY - shown) > 1) { stop(); return; }
    const dt = Math.min(0.064, Math.max(0, (now - last) / 1000));
    last = now;
    target = Math.min(target, limit());
    // 튕김 없는 스프링(임계 감쇠)의 정확한 식이라 주사율이 달라도 똑같이 움직여요.
    const omega = (2 * Math.PI) / RESPONSE;
    const distance = position - target;
    const pull = velocity + omega * distance;
    const decay = Math.exp(-omega * dt);
    position = target + (distance + pull * dt) * decay;
    velocity = (velocity - omega * pull * dt) * decay;
    if (Math.abs(position - target) < 0.4 && Math.abs(velocity) < 8) {
      show(target);
      stop();
      return;
    }
    show(position);
    frame = requestAnimationFrame(step);
  };

  const onWheel = (event) => {
    if (event.defaultPrevented || !event.cancelable || event.ctrlKey || event.shiftKey || event.metaKey || !event.deltaY) return;
    if (!finePointer?.matches || prefersReducedMotion()) { stop(); return; }
    const now = performance.now();
    if (!isMouseNotch(event) || now - lastTouchpad < TOUCHPAD_MS) {
      lastTouchpad = now;
      stop();
      return;
    }
    // 시트가 열려 본문이 잠겼거나(scrollLock.js), 카드를 끌어 옮기는 중이면 쉬어요.
    if (document.body.style.position === 'fixed' || document.documentElement.classList.contains('is-sorting') || inScrollBox(event.target)) { stop(); return; }

    const delta = event.deltaMode === 1 ? event.deltaY * LINE_PX : event.deltaY;
    if (frame && Math.abs(window.scrollY - shown) > 1) stop();
    const moving = Boolean(frame);
    const reversed = moving && Math.sign(delta) !== Math.sign(target - position);
    if (!moving || reversed) {
      position = window.scrollY;
      target = position;
      velocity = 0;
      shown = position;
    }
    streak = !reversed && now - lastNotch < STREAK_MS ? streak + 1 : 0;
    lastNotch = now;
    const gain = Math.min(GAIN_MAX, 1 + streak * GAIN_STEP);
    const next = Math.max(0, Math.min(limit(), target + delta * gain));
    if (!moving && next === position) return; // 이미 맨 위·맨 아래
    event.preventDefault();
    target = next;
    if (!moving) {
      last = now;
      frame = requestAnimationFrame(step);
    }
  };

  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('pointerdown', stop, true);
  window.addEventListener('keydown', stop, true);
  return () => {
    stop();
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('pointerdown', stop, true);
    window.removeEventListener('keydown', stop, true);
  };
};
