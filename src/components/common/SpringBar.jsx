import { useEffect, useLayoutEffect, useRef } from 'react';
import { animateSpring, prefersReducedMotion, SPRING } from '../../utils/motion.js';

// 막대 하나를 0에서 목표 길이(%)까지 스프링으로 키워요(DESIGN.md 3.16).
// - axis 'y'는 아래→위(height), 'x'는 왼→오(width).
// - start가 true가 된 뒤 delay(ms) 쉬었다가 자라요. 그 전엔 0.
// - 시작한 뒤 value가 바뀌면(정렬·기간 변경) 지금 보이는 길이에서 새 길이로 스프링.
// - 모션 줄이기면 길이는 바로 목표, 부모가 opacity 페이드만 해요.
const SpringBar = ({ value, axis = 'y', start, delay = 0, style, className }) => {
  const ref = useRef(null);
  const shown = useRef(0);
  const stop = useRef(null);
  const timer = useRef(null);
  const prop = axis === 'x' ? 'width' : 'height';

  const paint = (v) => {
    shown.current = v;
    if (ref.current) ref.current.style[prop] = `${Math.max(0, v)}%`;
  };

  useLayoutEffect(() => {
    if (prefersReducedMotion()) { paint(value); return undefined; }
    if (!start) { paint(0); return undefined; }
    const run = () => {
      stop.current?.();
      stop.current = animateSpring({ from: shown.current, to: value, ...SPRING.grow, onUpdate: paint, onComplete: () => { stop.current = null; } });
    };
    // 처음 자랄 때만 delay(막대별 시차). 그 뒤 값 변경은 바로.
    if (shown.current === 0 && delay) {
      timer.current = window.setTimeout(run, delay);
      return () => window.clearTimeout(timer.current);
    }
    run();
    return undefined;
  }, [value, start]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => { stop.current?.(); window.clearTimeout(timer.current); }, []);

  return <i ref={ref} className={className} style={{ ...style, [prop]: '0%' }} />;
};

export default SpringBar;
