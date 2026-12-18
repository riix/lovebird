import { useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion } from '../../utils/motion.js';

// 줄이 추가될 땐 펼쳐지며 나타나고, 뺄 땐 접히며 사라져요(DESIGN.md 3.19 회비 계산기).
// appear: 처음 화면을 그릴 때 이미 있던 줄은 펼치지 않아요(부모가 첫 렌더 뒤에 true로).
// leaving: true가 되면 접히고, 끝나면 onLeft(부모가 그때 목록에서 진짜로 빼요).
// 형제 사이 gap도 함께 줄였다 늘려서 아래 줄이 툭 튀지 않아요. 모션 줄이기면 .2초 페이드만.
const run = (node, entering, done) => {
  const reduced = prefersReducedMotion();
  const gap = parseFloat(getComputedStyle(node.parentElement).rowGap) || 0;
  const side = node.previousElementSibling ? 'marginTop' : 'marginBottom';
  const shown = reduced ? { opacity: 1 } : { height: `${node.offsetHeight}px`, [side]: '0px', opacity: 1, transform: 'scale(1)' };
  const hidden = reduced ? { opacity: 0 } : { height: '0px', [side]: `${-gap}px`, opacity: 0, transform: 'scale(.97)' };
  node.style.overflow = 'hidden';
  const animation = node.animate(entering ? [hidden, shown] : [shown, hidden], {
    duration: reduced ? 200 : entering ? 320 : 260,
    easing: entering ? 'cubic-bezier(.2, .9, .25, 1)' : 'cubic-bezier(.4, 0, .6, 1)',
    fill: entering ? 'none' : 'forwards',
  });
  animation.onfinish = () => { node.style.overflow = ''; done?.(); };
  return animation;
};

const Collapse = ({ as: Tag = 'div', appear, leaving, onLeft, children, ...rest }) => {
  const ref = useRef(null);
  const leftRef = useRef(onLeft);
  leftRef.current = onLeft;
  useLayoutEffect(() => {
    if (!appear || !ref.current) return undefined;
    const animation = run(ref.current, true);
    return () => animation.cancel();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!leaving || !ref.current) return;
    run(ref.current, false, () => leftRef.current?.());
  }, [leaving]);
  return <Tag ref={ref} {...rest}>{children}</Tag>;
};

export default Collapse;
