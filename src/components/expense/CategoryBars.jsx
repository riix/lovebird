import { useEffect, useLayoutEffect, useRef } from 'react';
import SpringBar from '../common/SpringBar.jsx';
import { formatCurrency, formatWonApprox } from '../../utils/currency.js';
import { animateSpring, prefersReducedMotion, SPRING } from '../../utils/motion.js';
import { formatShortMonth, shiftMonth } from '../../utils/month.js';
import { tip } from '../../utils/tooltip.js';

const RECENT = 3; // 기본으로 보여 주는 달 수. 그 앞 달들은 '6개월'에서만 펼쳐져요.
const BAR_DELAY = 200; // 시트가 다 올라온 뒤 막대가 자라기 시작하기까지(ms)
const BAR_STAGGER = 50; // 막대마다 시차(ms)
const monthNumber = (value) => `${Number(value.slice(5))}월`;

// 막대 툴팁(DESIGN.md 3.28): 그달의 정확한 금액과 앞 달보다 얼마나 늘고 줄었는지. '지난달과 비교'와 같은 표기(↑ 금액 (퍼센트)).
const getBarLines = ({ month, amount, before }) => {
  const diff = amount - before;
  const beforeName = monthNumber(shiftMonth(month, -1));
  return [
    `${formatShortMonth(month)} ${amount ? `${formatCurrency(amount)}원` : '지출 없음'}`,
    !before ? (amount ? `${beforeName}엔 없던 지출이에요` : null)
      : !diff ? `${beforeName}과 같아요`
      : `${beforeName}보다 ${diff > 0 ? '↑' : '↓'} ${formatCurrency(Math.abs(diff))}원 (${Math.round((Math.abs(diff) / before) * 100)}%)`,
  ].filter(Boolean);
};

// 카테고리 상세 시트의 월별 막대(DESIGN.md 3.16): 평소엔 최근 3달, '6개월'(wide)이면 막대가 좁아지며 앞의 세 달이 왼쪽에서 자라나요.
// 펼친 정도(0~1)를 스프링으로 움직여 CSS 변수 --wide에 넣고, 칸 폭·막대 폭·앞 세 달의 진하기는 모두 그 값에서 계산해요.
const CategoryBars = ({ bars, month, wide, color, opened }) => {
  const ref = useRef(null);
  const shown = useRef(null); // 지금 화면의 펼친 정도(0~100, 스프링이 멈추는 기준이 이 크기에 맞춰져 있어요)
  const wasOpened = useRef(false);

  useLayoutEffect(() => {
    const to = wide ? 100 : 0;
    const paint = (value) => {
      shown.current = value;
      ref.current?.style.setProperty('--wide', Math.max(0, value / 100));
    };
    if (shown.current === null || prefersReducedMotion()) { paint(to); return undefined; }
    return animateSpring({ from: shown.current, to, ...SPRING.grow, onUpdate: paint });
  }, [wide]);
  useEffect(() => { wasOpened.current = opened; }, [opened]);

  const olderCount = bars.length - RECENT;
  const visible = wide ? bars : bars.slice(olderCount);
  const maxBar = Math.max(1, ...visible.map((bar) => bar.amount)); // 보이는 달 중 가장 큰 금액이 꽉 찬 막대
  const wait = wasOpened.current ? 0 : BAR_DELAY; // 기다리는 건 시트가 열릴 때만, 기간을 바꿀 땐 바로

  return (
    <section ref={ref} className={`category-bars${opened ? ' is-shown' : ''}`} aria-label={`최근 ${visible.length}개월`}>
      {bars.map((bar, index) => {
        const older = index < olderCount;
        const folded = older && !wide;
        const order = wide ? index : Math.max(0, index - olderCount);
        const className = ['category-bar has-tip', bar.inPeriod && 'is-in', bar.month === month && 'is-current', older && 'is-older', folded && 'is-folded'].filter(Boolean).join(' ');
        return (
          <div key={bar.month} role="img" tabIndex={folded ? -1 : 0} aria-hidden={folded || undefined} aria-label={getBarLines(bar).join(', ')} {...tip(() => getBarLines(bar).map((line) => <p key={line}>{line}</p>))} className={className}>
            <small>{bar.amount ? formatWonApprox(bar.amount).replace(' 원', '').replace('원', '') : ''}</small>
            <span className="category-bar-track"><SpringBar value={bar.amount && !folded ? Math.max(4, (bar.amount / maxBar) * 100) : 0} start={opened} delay={wait + order * BAR_STAGGER} style={{ backgroundColor: color }} /></span>
            <em>{bar.month === month && <>{month.slice(0, 4)}년<br /></>}{monthNumber(bar.month)}</em>
          </div>
        );
      })}
    </section>
  );
};

export default CategoryBars;
