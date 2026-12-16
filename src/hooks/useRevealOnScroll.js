import { useEffect, useRef } from 'react';
import { getRevealRootMargin } from './revealRootMargin.js';

// 목록 안의 [data-reveal] 요소가 화면(하단 툴바가 있으면 툴바 위)에 들어오면 is-inview 클래스를 붙여 한 번만 떠오르게 해요.
// 같은 순간 함께 들어온 요소는 0.06초 간격으로 차례로 나타나요.
// deps가 바뀌면(필터·월 이동) 새로 그려진 요소만 더 지켜보고, 이미 나타난 요소는 그대로 둬요.
const useRevealOnScroll = (deps = []) => {
  const ref = useRef(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const pending = [...root.querySelectorAll('[data-reveal]:not(.is-inview)')];
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof IntersectionObserver === 'undefined') {
      pending.forEach((node) => node.classList.add('is-inview'));
      return undefined;
    }
    const observer = new IntersectionObserver((entries) => {
      entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        .forEach((entry, index) => {
          entry.target.style.setProperty('--reveal-delay', `${index * 60}ms`);
          entry.target.classList.add('is-inview');
          observer.unobserve(entry.target);
        });
    }, { threshold: 0.15, rootMargin: getRevealRootMargin(0.04) });
    pending.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, deps);

  return ref;
};

export default useRevealOnScroll;
