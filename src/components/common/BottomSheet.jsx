import { useEffect, useLayoutEffect, useRef } from 'react';
import { animateSpring, createVelocityTracker, prefersReducedMotion, project, rubberband, SPRING } from '../../utils/motion.js';
import { useBodyScrollLock } from '../../utils/scrollLock.js';
import useFocusReturn from '../../hooks/useFocusReturn.js';
import useFocusTrap from '../../hooks/useFocusTrap.js';

const DRAG_START_PX = 6; // 이만큼 움직여야 끌기로 봐요(그 전엔 누르기)
const openSheets = []; // 겹쳐 열린 시트(아래→위). Esc는 맨 위 시트만 닫아요
const FADE_MS = 200; // 모션 줄이기일 때 열고 닫는 페이드

// 아래에서 올라오는 시트(월 선택·고정 지출·카테고리 상세·지출 기록 공용, DESIGN.md 3.14).
// - 열기·닫기는 스프링(튕김 없음). 배경 어둡기는 시트 위치를 따라가요.
// - 손잡이·제목 줄을 잡고 끌면 손가락을 그대로 따라오고, 위로는 고무줄처럼 버텨요.
// - 놓을 때 속도로 내다본 위치가 시트 절반을 넘으면 그 속도 그대로 닫히고, 아니면 살짝 튕기며 제자리로.
// - 열리거나 닫히는 중에도 다시 잡을 수 있어요(지금 보이는 위치에서 이어서).
// - 모션 줄이기면 미끄러지지 않고 짧게 페이드만 해요.
// - 열려 있는 동안 뒤 본문은 스크롤되지 않아요. 키보드가 올라오면 보이는 영역 안에 머물러요.
// children(close): close(after)는 닫는 효과가 끝난 뒤 after를 불러요.
// dismissible=false면 바깥(배경)을 눌러도 닫히지 않아요(✕·끌기·Esc로는 닫혀요).
// closeRef: 바깥에서 닫는 효과를 부를 때(예: 저장이 끝나면 닫기).
// onOpened: 다 올라왔을 때(모션 줄이기면 페이드가 끝났을 때) 한 번 불러요.
const BottomSheet = ({ className = '', labelledBy, dismissible = true, closeRef, onClose, onOpened, children }) => {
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
    if (reduced.current) {
      const timer = window.setTimeout(() => onOpened?.(), FADE_MS);
      return () => window.clearTimeout(timer);
    }
    paint(height());
    // 눈으로 보기에 다 올라온 순간(2px 안쪽) onOpened. 스프링 꼬리가 끝날 때까지 기다리지 않아요.
    let opened = false;
    const notify = () => { if (!opened) { opened = true; onOpened?.(); } };
    stop.current = animateSpring({
      from: y.current, to: 0, ...SPRING.default,
      onUpdate: (value) => { paint(value); if (value < 2) notify(); },
      onComplete: () => { stop.current = null; notify(); },
    });
    return () => stop.current?.();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (closeRef) closeRef.current = close;
  const closeLatest = useRef(close);
  closeLatest.current = close;

  useBodyScrollLock();
  useFocusReturn();
  useFocusTrap(sheetRef);

  useEffect(() => {
    // 처음 열릴 때만: 안에서 이미 포커스를 가져간 칸(예: 금액)이 없으면 닫기 버튼에.
    const sheet = sheetRef.current;
    if (sheet && !sheet.contains(document.activeElement)) sheet.querySelector('.sheet-close')?.focus();
    openSheets.push(rootRef);
    const onKey = (event) => { if (event.key === 'Escape' && openSheets[openSheets.length - 1] === rootRef) closeLatest.current(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); openSheets.splice(openSheets.indexOf(rootRef), 1); };
  }, []);

  // 화면 키보드가 올라오면(보이는 영역이 줄면) 시트를 그 영역 안에 두어요.
  // iOS는 키보드에 가려질 칸을 보이게 하려고 화면 전체를 위로 밀어 올리는데(visualViewport.offsetTop),
  // 시트를 줄어든 영역에 다시 맞추면 그 칸이 도로 키보드 아래로 내려가요. 그래서 맞춘 뒤엔
  // 포커스된 칸이 시트 스크롤 영역 안에 보이도록 시트 안쪽만 스크롤해요(화면 전체는 건드리지 않아요).
  useEffect(() => {
    const viewport = window.visualViewport;
    const root = rootRef.current;
    if (!viewport || !root) return undefined;
    const timers = [];
    const reveal = () => {
      const field = document.activeElement;
      if (!field || !root.contains(field) || !field.matches('input:not([type="date"]), textarea')) return;
      if (field.closest('[data-revealing]')) return; // 금액 칸 경고가 부드럽게 스크롤하는 중
      const body = field.closest('.month-sheet-body');
      if (!body) return;
      const gap = 16;
      const box = body.getBoundingClientRect();
      const rect = field.getBoundingClientRect();
      // 칸 바로 아래 붙은 목록(메모 자동완성 등)은 감싼 요소에 data-sheet-reveal을 달면 같이 보이게(넘치면 칸을 맨 위로).
      const group = field.closest('[data-sheet-reveal]')?.getBoundingClientRect() || rect;
      let delta = 0;
      if (group.bottom > box.bottom - gap) delta = Math.min(group.bottom - (box.bottom - gap), rect.top - (box.top + gap));
      else if (rect.top < box.top + gap) delta = rect.top - (box.top + gap);
      if (Math.abs(delta) >= 1) body.scrollTop += delta;
    };
    const fit = () => {
      root.style.top = `${viewport.offsetTop}px`;
      root.style.height = `${viewport.height}px`;
    };
    // iOS는 키보드가 올라오는 동안 스스로도 스크롤을 고쳐서, 다 올라온 뒤에 한 번 더 확인해요.
    const settle = () => {
      fit();
      window.requestAnimationFrame(reveal);
      timers.forEach(window.clearTimeout);
      timers.length = 0;
      timers.push(window.setTimeout(reveal, 320));
    };
    const onFocusIn = () => { timers.push(window.setTimeout(reveal, 60)); };
    fit();
    viewport.addEventListener('resize', settle);
    viewport.addEventListener('scroll', fit);
    root.addEventListener('focusin', onFocusIn);
    return () => {
      timers.forEach(window.clearTimeout);
      viewport.removeEventListener('resize', settle);
      viewport.removeEventListener('scroll', fit);
      root.removeEventListener('focusin', onFocusIn);
    };
  }, []);

  // 끌기는 스크롤 영역 밖(손잡이·제목·합계 줄)에서만 시작해요. 스크롤 영역은 그대로 스크롤.
  const onPointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!sheetRef.current.contains(event.target)) return; // 이 시트에서 연 다른 시트(월 선택)의 끌기가 React 트리를 타고 올라온 것
    if (event.target.closest('.month-sheet-body, input, textarea')) return;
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
      <div className="sheet-scrim" ref={scrimRef} onClick={() => { if (dismissible) close(); }} />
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
