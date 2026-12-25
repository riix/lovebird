import { useCallback, useLayoutEffect, useRef } from 'react';

const TOP = 50; // 붙어 있을 때 창 위 여백(--page-top, 지출 내역 왼쪽 칸과 같아요)
const BOTTOM = 40; // 창 아래 여백(--space-10)

// PC 두 칸에서 왼쪽 칸을 스크롤해도 붙어 있게 해요(DESIGN.md 3.11). 붙는 건 CSS sticky가 하고, 여기선 붙을 자리(--pin-top)만 정해요.
// - 칸이 창보다 짧으면 위 50px에, 길면 칸의 아래 끝이 창 아래 40px 위에 왔을 때 붙어요(아래쪽이 잘리지 않게).
// - 붙어 있는 동안 칸이 길어지면(해설 펼치기 등) 보던 자리를 지키고, 더 내리는 만큼만 아래쪽을 보여줘요.
// 돌려주는 sync()는 카드를 옮긴 직후처럼 바로 자리를 재야 할 때 불러요. isPinned()는 지금 붙어 있는지.
const usePinnedColumn = (ref, enabled) => {
  const top = useRef(null);

  const isPinned = useCallback(() => {
    const node = ref.current;
    return Boolean(node) && node.getBoundingClientRect().top - node.parentElement.getBoundingClientRect().top > 1;
  }, [ref]);
  const sync = useCallback((scrolled = 0) => {
    const node = ref.current;
    if (!node || !enabled) return;
    const end = Math.min(TOP, window.innerHeight - node.offsetHeight - BOTTOM);
    const next = top.current !== null && end < top.current && isPinned() ? Math.max(end, top.current - Math.max(0, scrolled)) : end;
    if (next === top.current) return;
    top.current = next;
    node.style.setProperty('--pin-top', `${next}px`);
  }, [ref, enabled, isPinned]);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !enabled) return undefined;
    let last = window.scrollY;
    const onScroll = () => {
      if (document.body.style.position === 'fixed') return; // 시트가 열려 본문이 잠긴 동안(scrollLock)
      const scrolled = window.scrollY - last;
      last = window.scrollY;
      sync(scrolled);
    };
    const onResize = () => sync();
    sync();
    const observer = new ResizeObserver(onResize);
    observer.observe(node);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      node.style.removeProperty('--pin-top');
      top.current = null;
    };
  }, [ref, enabled, sync]);

  return { sync, isPinned };
};

export default usePinnedColumn;
