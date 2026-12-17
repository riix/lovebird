import { useEffect, useLayoutEffect, useRef } from 'react';
import { animateSpring, createVelocityTracker, prefersReducedMotion, project, rubberband, SPRING } from '../../utils/motion.js';

const DRAG_START_PX = 6; // 이만큼 움직여야 끌기로 봐요(그 전엔 누르기)
const FADE_MS = 200; // 모션 줄이기일 때 열고 닫는 페이드

// 아래에서 올라오는 시트(월 선택·고정 지출 공용, DESIGN.md 3.2·3.14).
// - 열기·닫기는 스프링(튕김 없음). 배경 어둡기는 시트 위치를 따라가요.
// - 손잡이·제목 줄을 잡고 끌면 손가락을 그대로 따라오고, 위로는 고무줄처럼 버텨요.
// - 놓을 때 속도로 내다본 위치가 시트 절반을 넘으면 그 속도 그대로 닫히고, 아니면 살짝 튕기며 제자리로.
// - 열리거나 닫히는 중에도 다시 잡을 수 있어요(지금 보이는 위치에서 이어서).
// - 모션 줄이기면 미끄러지지 않고 짧게 페이드만 해요.
// children(close): close(after)는 닫는 효과가 끝난 뒤 after를 불러요.
const BottomSheet = ({ className = '', labelledBy, onClose, children }) => {
  const rootRef = useRef(null);
  const scrimRef = useRef(null);
  const sheetRef = useRef(null);
  const y = useRef(0);
  const stop = useRef(null);
  const drag = useRef(null);
  const closing = useRef(false);
  const tracker = useRef(createVelocityTracker());
  const reduced = useRef(prefersReducedMotion());

  const height = () => sheetRef.current?.offsetHeight || window.innerHeight;
  const paint = (value) => {
    y.current = value;
    if (!sheetRef.current) return;
    sheetRef.current.style.transform = value ? `translate3d(0, ${value}px, 0)` : '';
    scrimRef.current.style.opacity = String(Math.min(1, Math.max(0, 1 - value / height())));
  };
  const animateTo = (to, spring, velocity = 0, onDone) => {
    stop.current?.();
    stop.current = animateSpring({ from: y.current, to, velocity, ...spring, onUpdate: paint, onComplete: () => { stop.current = null; onDone?.(); } });
  };

  const close = (after, velocity = 0) => {
    if (closing.current) return;
    closing.current = true;
    const finish = () => { after?.(); onClose(); };
    if (reduced.current && !velocity) {
      rootRef.current?.classList.add('is-closing');
      window.setTimeout(finish, FADE_MS);
      return;
    }
    animateTo(height(), SPRING.dismiss, velocity, finish);
  };

  useLayoutEffect(() => {
    if (reduced.current) return undefined;
    paint(height());
    animateTo(0, SPRING.default);
    return () => stop.current?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    sheetRef.current?.querySelector('.sheet-close')?.focus();
    const onKey = (event) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // 끌기는 스크롤 영역 밖(손잡이·제목·합계 줄)에서만 시작해요. 스크롤 영역은 그대로 스크롤.
  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target.closest('.month-sheet-body')) return;
    drag.current = { startY: event.clientY, startValue: y.current, active: false };
  };
  const onPointerMove = (event) => {
    const current = drag.current;
    if (!current) return;
    if (!current.active) {
      if (Math.abs(event.clientY - current.startY) < DRAG_START_PX) return;
      // 움직이던 시트를 잡으면 그 자리에서 멈추고 손가락을 따라와요(닫히던 중이면 닫기 취소).
      stop.current?.();
      stop.current = null;
      closing.current = false;
      Object.assign(current, { active: true, startY: event.clientY, startValue: y.current });
      tracker.current.reset();
      sheetRef.current.setPointerCapture(event.pointerId);
    }
    tracker.current.add(event.clientY);
    const raw = current.startValue + (event.clientY - current.startY);
    paint(raw < 0 ? rubberband(raw, height()) : raw);
  };
  const onPointerUp = () => {
    const current = drag.current;
    drag.current = null;
    if (!current?.active) return;
    const velocity = tracker.current.velocity();
    if (y.current + project(velocity) > height() / 2) close(undefined, Math.max(velocity, 1));
    else animateTo(0, SPRING.settle, velocity);
  };

  return (
    <div className={`sheet-backdrop${reduced.current ? ' is-reduced' : ''}`} ref={rootRef}>
      <div className="sheet-scrim" ref={scrimRef} onClick={() => close()} />
      <div
        className={`month-sheet ${className}`.trim()}
        ref={sheetRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <span className="sheet-grabber" aria-hidden="true" />
        {children(close)}
      </div>
    </div>
  );
};

export default BottomSheet;
