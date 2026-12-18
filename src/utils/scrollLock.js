import { useEffect } from 'react';

// 위에 뜨는 레이어(시트·확인 창)가 열려 있는 동안 뒤 본문이 스크롤되지 않게 해요.
// iOS Safari는 overflow: hidden만으로는 손가락 스크롤이 새어 나가서, 본문을 지금 위치 그대로 고정(position: fixed)했다가
// 마지막 레이어가 닫히면 풀고 원래 위치로 돌려놔요. 여러 레이어가 겹쳐도 한 번만 잠그고 한 번만 풀어요.
let locks = 0;
let saved = null;

const lock = () => {
  if (locks++ === 0) {
    const { body, documentElement } = document;
    const y = window.scrollY;
    const scrollbar = window.innerWidth - documentElement.clientWidth; // PC: 스크롤바가 사라져 화면이 옆으로 밀리지 않게
    saved = { y, style: body.getAttribute('style') };
    Object.assign(body.style, { position: 'fixed', top: `${-y}px`, left: '0', right: '0', overflow: 'hidden', paddingRight: scrollbar > 0 ? `${scrollbar}px` : '' });
  }
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (--locks > 0) return;
    const { body } = document;
    if (saved.style === null) body.removeAttribute('style');
    else body.setAttribute('style', saved.style);
    window.scrollTo({ top: saved.y, behavior: 'instant' });
    saved = null;
  };
};

export const useBodyScrollLock = (active = true) => {
  useEffect(() => (active ? lock() : undefined), [active]);
};
