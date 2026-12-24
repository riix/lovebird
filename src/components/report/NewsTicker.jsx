import { useEffect, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import { prefersReducedMotion } from '../../utils/motion.js';
import { isUsingKeyboard } from '../../hooks/useFocusReturn.js';

const TICKER_MS = 3200;
const LINES_KEY = 'inko.tickerLines';
export const LINE_OPTIONS = [{ value: 1, label: '1줄씩 보기' }, { value: 3, label: '3줄씩 보기' }];

// 한 번에 보이는 줄 수: 기본 1줄이고, 3줄을 고른 경우만 기기에 저장해요.
export const readTickerLines = () => { try { return window.localStorage.getItem(LINES_KEY) === '3' ? 3 : 1; } catch { return 1; } };
export const saveTickerLines = (count) => {
  try { if (count === 3) window.localStorage.setItem(LINES_KEY, '3'); else window.localStorage.removeItem(LINES_KEY); } catch { /* 저장 못 해도 이번엔 고른 대로 보여요 */ }
};

// 대시보드 뉴스티커(DESIGN.md 3.31): 그달 이야기를 한 줄씩 아래→위로 밀어 올려요. 누르면 문구를 고르는 시트.
// onOpen이 없으면 시트 맨 위 미리보기: 똑같이 돌지만 누를 수 없고, 화면 읽기는 건너뛰어요(바로 아래 목록에 같은 문장이 있어요).
// lines: [{ key, node }], count: 한 번에 보이는 줄 수. 줄이 count 이하이거나 모션 줄이기면 돌지 않아요.
const NewsTicker = ({ lines, count: picked, label, onOpen }) => {
  const count = lines.length > 1 ? picked : 1; // 문구가 하나뿐이면 3줄씩이어도 1줄씩 모습(긴 문구가 잘리지 않고 두 줄까지)
  const [step, setStep] = useState(0);
  const [reduceMotion] = useState(prefersReducedMotion);
  // 마우스를 올리거나 키보드 포커스가 있는 동안은 잠깐 멈춰요.
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const paused = hovered || focused;
  const rolls = !reduceMotion && lines.length > count;
  useEffect(() => setStep(0), [lines.length, count, rolls]);
  useEffect(() => {
    if (!rolls || paused) return undefined;
    const timer = window.setInterval(() => setStep((value) => value + 1), TICKER_MS);
    return () => window.clearInterval(timer);
  }, [lines.length, count, rolls, paused]);
  if (!lines.length) return null;
  // 밀려 올라가는 동안엔 방금 나간 줄까지 한 줄 더 그려요.
  const first = rolls && step ? step - 1 : 0;
  const shown = rolls
    ? Array.from({ length: count + (step ? 1 : 0) }, (_, index) => first + index)
    : lines.slice(0, count).map((_, index) => index);
  const className = `news-ticker${count > 1 ? ' is-multi' : ''}`;
  const hover = { onPointerEnter: (event) => setHovered(event.pointerType === 'mouse'), onPointerLeave: () => setHovered(false) };
  const rolling = (
    <>
      <span className="news-mark" aria-hidden="true"><Icon name="megaphone" size={18} strokeWidth={1.8} /></span>
      <span className="news-window" aria-hidden="true" style={{ '--news-count': Math.min(count, lines.length) }}>
        <span key={step} className={`news-track${rolls && step ? ' is-rolling' : ''}`}>
          {shown.map((position, index) => {
            const line = lines[position % lines.length];
            // 3줄씩: 맨 윗자리 줄만 크게. 밀려 올라갈 땐 나가는 줄(0)은 큰 채로, 새로 맨 위가 되는 줄(1)은 커지면서 올라가요.
            const lead = count > 1 && (index === 0 || (index === 1 && step > 0 && rolls));
            return <span key={position} className={`news-line${lead ? ' is-lead' : ''}`}><span>{line.node}</span></span>;
          })}
        </span>
      </span>
    </>
  );
  if (!onOpen) return <div className={`${className} is-preview`} aria-hidden="true" {...hover}>{rolling}</div>;
  return (
    <button type="button" className={className} onClick={onOpen} aria-haspopup="dialog" {...hover} onFocus={() => setFocused(isUsingKeyboard())} onBlur={() => setFocused(false)}>
      {/* 화면 읽기: 도는 줄 대신 첫 문구만 읽어요 */}
      <span className="sr-only">{label}, {lines.length}가지. {lines[0].node}</span>
      {rolling}
      <Icon name="chevronRight" size={16} strokeWidth={2.2} />
    </button>
  );
};

export default NewsTicker;
