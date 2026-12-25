import { useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../utils/motion.js';

// 앱 시작 스플래시(DESIGN.md 3.10): 초록 바탕 위 큰 심볼. 두 잉꼬의 몸 안쪽이 불러온 만큼 코랄 물결로 차올라요.
// 진행률은 실제 단계(stage)에 맞춰 상한까지 천천히 차오르고,
// done이 되면 100%까지 채운 뒤 onFinished를 불러 첫 화면으로 넘어가요.
const STAGE_CAP = [45, 90]; // 0: 로그인 확인, 1: 가계부 불러오기
const TICK_MS = 120;
const FILL_MS = 320; // entry.less .splash-level transition과 같게
// 물결의 윗선 자리(심볼 높이의 %). 0%면 몸 바로 아래, 100%면 물결의 골까지 머리 위로 올라가요.
const LEVEL_EMPTY = 88;
const LEVEL_FULL = 13;
// 물결 두 번이 심볼 폭 하나예요. 그림은 심볼 폭의 두 배라 한 물결(-25%)만큼 옮기면 처음과 이어져요.
const Wave = ({ className }) => (
  <svg className={`splash-wave ${className}`} viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 3Q12.5 -3 25 3T50 3T75 3T100 3T125 3T150 3T175 3T200 3V100H0Z" />
  </svg>
);

export default function Splash({ stage = 0, done = false, onFinished }) {
  const [progress, setProgress] = useState(8);
  const finishedRef = useRef(false);

  useEffect(() => {
    if (done) return undefined;
    const cap = STAGE_CAP[Math.min(stage, STAGE_CAP.length - 1)];
    const timer = window.setInterval(() => {
      setProgress((current) => (current >= cap ? current : current + Math.max((cap - current) * 0.12, 0.4)));
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [stage, done]);

  useEffect(() => {
    if (!done || finishedRef.current) return undefined;
    setProgress(100);
    const timer = window.setTimeout(() => {
      finishedRef.current = true;
      onFinished?.();
    }, prefersReducedMotion() ? 0 : FILL_MS + 80);
    return () => window.clearTimeout(timer);
  }, [done, onFinished]);

  const value = Math.round(Math.min(progress, 100));

  return (
    <div className="splash" role="status" aria-live="polite">
      <div
        className="splash-symbol"
        role="progressbar"
        aria-label="가계부 불러오는 중"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <div className="splash-fill">
          <div className="splash-level" style={{ transform: `translateY(${LEVEL_EMPTY - (LEVEL_EMPTY - LEVEL_FULL) * (value / 100)}%)` }}>
            <Wave className="is-back" />
            <Wave className="is-front" />
          </div>
        </div>
        <img className="splash-logo" src="/brand/symbol-splash.webp" alt="" width="480" height="382" />
      </div>
      <p className="splash-text">가계부를 불러오는 중…</p>
    </div>
  );
}
