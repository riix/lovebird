import { useSyncExternalStore } from 'react';

// 뉴스티커 '자동으로 넘기기'(DESIGN.md 3.31): 기본은 켜짐이고, 끈 경우만 기기에 저장해요. 시트에서 바꾸면 대시보드에 바로 반영돼요.
const AUTO_KEY = 'inko.tickerAuto';
const listeners = new Set();
let auto = (() => { try { return window.localStorage.getItem(AUTO_KEY) !== 'off'; } catch { return true; } })();

const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const setAuto = (next) => {
  auto = next;
  try { if (next) window.localStorage.removeItem(AUTO_KEY); else window.localStorage.setItem(AUTO_KEY, 'off'); } catch { /* 저장 못 해도 이번엔 고른 대로 */ }
  listeners.forEach((listener) => listener());
};

const useTickerAuto = () => [useSyncExternalStore(subscribe, () => auto), setAuto];

export default useTickerAuto;
