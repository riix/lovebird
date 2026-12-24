import { useEffect } from 'react';

const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]';
const traps = []; // 겹쳐 열린 창(아래→위). Tab은 맨 위 창 안에서만 돌아요

const isShown = (node) => node.getClientRects().length > 0 && getComputedStyle(node).visibility !== 'hidden';
// 라디오 묶음은 고른 것 하나만 Tab이 멈춰요.
const isRadioStop = (node, all) => node.type !== 'radio' || node.checked || !all.some((other) => other.type === 'radio' && other.name === node.name && other.checked);
const getStops = (root) => {
  const all = [...root.querySelectorAll(FOCUSABLE)].filter((node) => node.tabIndex >= 0 && isShown(node));
  return all.filter((node) => isRadioStop(node, all));
};

// 시트·확인 창이 열려 있는 동안 Tab 초점이 뒤 화면으로 빠져나가지 않고 창 안에서 돌게 해요(DESIGN.md 3.32).
const useFocusTrap = (ref) => {
  useEffect(() => {
    traps.push(ref);
    const onKeyDown = (event) => {
      if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey || traps[traps.length - 1] !== ref || !ref.current) return;
      const stops = getStops(ref.current);
      if (!stops.length) { event.preventDefault(); return; }
      const active = document.activeElement;
      const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
      if (ref.current.contains(active) && active !== edge) return;
      event.preventDefault();
      (event.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => { window.removeEventListener('keydown', onKeyDown, true); traps.splice(traps.indexOf(ref), 1); };
  }, [ref]);
};

export default useFocusTrap;
