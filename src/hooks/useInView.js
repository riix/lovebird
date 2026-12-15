import { useEffect, useRef, useState } from 'react';

// Returns [ref, inView]. inView turns true once the element (the chart's parent
// container) enters the viewport and stays true, so each chart animates once.
// The element must stay in view for a moment (dwell), so a section that only
// flashes into view while the page is still loading data does not fire early.
const useInView = ({ threshold = 0.3, rootMargin = '0px 0px -8% 0px', dwell = 180 } = {}) => {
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
    }, { threshold, rootMargin });
    observer.observe(node);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [inView, threshold, rootMargin, dwell]);

  return [ref, inView];
};

export default useInView;
