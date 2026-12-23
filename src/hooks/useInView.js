import { useEffect, useRef, useState } from 'react';
import { getRevealRootMargin } from './revealRootMargin.js';

// Returns [ref, inView]. inView turns true once the element (the chart's parent
// container) enters the viewport and stays true, so each chart animates once.
// The element must stay in view for a moment (dwell), so a section that only
// flashes into view while the page is still loading data does not fire early.
// 기준선은 화면 하단(하단 툴바가 있으면 툴바 위)에서 화면 높이의 8% 위예요. rootMargin을 넘기면 그 값을 써요.
// watch: 바뀌면 요소를 다시 찾아 지켜봐요(카드가 옆 칸으로 옮겨져 새로 그려질 때).
const useInView = ({ threshold = 0.3, rootMargin, dwell = 180, watch } = {}) => {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node || inView) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return undefined;
    }
    let timer = null;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries[entries.length - 1].isIntersecting;
      window.clearTimeout(timer);
      if (visible) {
        timer = window.setTimeout(() => {
          setInView(true);
          observer.disconnect();
        }, dwell);
      }
    }, { threshold, rootMargin: rootMargin ?? getRevealRootMargin(0.08) });
    observer.observe(node);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [inView, threshold, rootMargin, dwell, watch]);

  return [ref, inView];
};

export default useInView;
