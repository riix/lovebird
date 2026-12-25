import { useEffect, useRef } from 'react';

const HOLD_MS = 500; // 이만큼 누르고 있으면 옮기기 시작
const SLOP_TOUCH = 10; // 그 전에 이만큼 움직이면 스크롤·넘기기로 보고 양보해요
const SLOP_MOUSE = 5;
const CLICK_GUARD_MS = 350; // 놓은 직후의 클릭은 누르기로 치지 않아요

// 길게 눌러 끌기(DESIGN.md 3.27): containerRef 안의 [data-sort-id]를 .5초 누르고 있으면 onStart(id, point),
// 그 뒤 손가락을 따라 onMove(point), 놓으면 onEnd(), 취소(Esc·전화 등)면 onCancel().
// 짧게 누르기·스크롤·달력 넘기기는 그대로예요. onStart가 false를 돌려주면 시작하지 않아요.
const useLongPressDrag = (containerRef, handlers) => {
  const latest = useRef(handlers);
  latest.current = handlers;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;
    let press = null; // { id, pointerId, target, touch, x, y, active }
    let timer = 0;
    let releasing = false;

    const onTouchMove = (event) => { if (press?.active && event.cancelable) event.preventDefault(); };
    const onWheel = (event) => { if (press?.active) event.preventDefault(); };

    const clear = () => {
      window.clearTimeout(timer);
      if (!press) return;
      // 누르던 글자가 끄는 사이 바뀌어 사라져도(돌아가는 요약) 스크롤이 끼어들지 않게 그 요소에도 붙여 둔 것
      press.target.removeEventListener('touchmove', onTouchMove);
      document.documentElement.classList.remove('is-sorting');
      press = null;
    };

    const start = () => {
      if (!press) return;
      // 달력 같은 안쪽 끌기에는 '손을 뗐다'고 알려서 함께 움직이지 않게 해요.
      releasing = true;
      press.target.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: press.pointerId }));
      releasing = false;
      if (latest.current.onStart(press.id, { x: press.x, y: press.y }) === false) { clear(); return; }
      press.active = true;
      try { container.setPointerCapture(press.pointerId); } catch { /* 이미 뗀 손가락 */ }
      window.getSelection?.()?.removeAllRanges();
      document.documentElement.classList.add('is-sorting');
      navigator.vibrate?.(10);
    };

    const guardClick = () => {
      const stop = (event) => { event.stopPropagation(); event.preventDefault(); };
      window.addEventListener('click', stop, { capture: true, once: true });
      window.setTimeout(() => window.removeEventListener('click', stop, true), CLICK_GUARD_MS);
    };

    const finish = (type) => {
      const active = press?.active;
      clear();
      if (!active) return;
      guardClick();
      latest.current[type]();
    };

    // 아직 누르고 있는데 취소(Esc·다른 창으로 이동): 나중에 손을 뗄 때 생기는 클릭도 막아요.
    const cancelHeld = () => {
      finish('onCancel');
      window.addEventListener('pointerup', guardClick, { capture: true, once: true });
    };

    const onPointerDown = (event) => {
      if (press || !event.isPrimary || (event.pointerType === 'mouse' && event.button !== 0)) return;
      if (event.pointerType !== 'mouse' && event.target.closest?.('[data-hold-copy]')) return; // 지출 줄은 꾹 눌러 복사(3.30)
      if (event.target.matches?.('input, textarea')) return; // 적는 칸을 꾹 누르면 붙여넣기·커서 옮기기
      const item = event.target.closest?.('[data-sort-id]');
      if (!item || !container.contains(item)) return;
      press = { id: item.dataset.sortId, pointerId: event.pointerId, target: event.target, touch: event.pointerType !== 'mouse', x: event.clientX, y: event.clientY, active: false };
      press.target.addEventListener('touchmove', onTouchMove, { passive: false });
      timer = window.setTimeout(start, HOLD_MS);
    };
    const onPointerMove = (event) => {
      if (!press || event.pointerId !== press.pointerId) return;
      if (press.active) {
        event.stopPropagation();
        latest.current.onMove({ x: event.clientX, y: event.clientY });
        return;
      }
      if (Math.hypot(event.clientX - press.x, event.clientY - press.y) > (press.touch ? SLOP_TOUCH : SLOP_MOUSE)) clear();
    };
    const onPointerUp = (event) => {
      if (releasing || !press || event.pointerId !== press.pointerId) return;
      finish('onEnd');
    };
    const onPointerCancel = (event) => { if (press && event.pointerId === press.pointerId) finish('onCancel'); };
    const onTouchEnd = (event) => { if (press?.active && event.cancelable) event.preventDefault(); };
    const onScroll = () => { if (press && !press.active) clear(); };
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || !press?.active) return;
      event.stopPropagation();
      cancelHeld();
    };
    const onBlur = () => { if (press?.active) cancelHeld(); else clear(); };
    // 길게 누를 때 뜨는 휴대폰 메뉴와 링크 끌기·글자 선택 막기
    const onContextMenu = (event) => { if (press?.touch || press?.active) event.preventDefault(); };
    const onNativeDrag = (event) => { if (press?.active) event.preventDefault(); else if (event.type === 'dragstart') clear(); };

    container.addEventListener('pointerdown', onPointerDown);
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    container.addEventListener('touchend', onTouchEnd, { passive: false });
    container.addEventListener('contextmenu', onContextMenu);
    container.addEventListener('dragstart', onNativeDrag);
    document.addEventListener('selectstart', onNativeDrag);
    window.addEventListener('pointermove', onPointerMove, true);
    window.addEventListener('pointerup', onPointerUp, true);
    window.addEventListener('pointercancel', onPointerCancel, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('blur', onBlur);
    return () => {
      clear();
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('touchend', onTouchEnd);
      container.removeEventListener('contextmenu', onContextMenu);
      container.removeEventListener('dragstart', onNativeDrag);
      document.removeEventListener('selectstart', onNativeDrag);
      window.removeEventListener('pointermove', onPointerMove, true);
      window.removeEventListener('pointerup', onPointerUp, true);
      window.removeEventListener('pointercancel', onPointerCancel, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('blur', onBlur);
    };
  }, [containerRef]);
};

export default useLongPressDrag;
