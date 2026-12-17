import { useEffect, useRef, useState } from 'react';

// 앱 시작 스플래시: 큰 심볼 + 로딩 진행 막대.
// 진행률은 실제 단계(stage)에 맞춰 상한까지 천천히 차오르고,
// done이 되면 100%까지 채운 뒤 onFinished를 불러 첫 화면으로 넘어가요.
const STAGE_CAP = [45, 90]; // 0: 로그인 확인, 1: 가계부 불러오기
const TICK_MS = 120;
const FILL_MS = 320; // app.less .splash-progress-fill transition과 같게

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
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(() => {
      finishedRef.current = true;
      onFinished?.();
    }, reduceMotion ? 0 : FILL_MS + 80);
    return () => window.clearTimeout(timer);
  }, [done, onFinished]);

  const value = Math.round(Math.min(progress, 100));

  return (
    <div className="splash" role="status" aria-live="polite">
      <img className="splash-logo" src="/brand/symbol-splash.webp" alt="" width="320" height="257" decoding="async" />
      <div
        className="splash-progress"
        role="progressbar"
        aria-label="가계부 불러오는 중"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={value}
      >
        <span className="splash-progress-fill" style={{ transform: `scaleX(${value / 100})` }} />
      </div>
      <p className="splash-text">가계부를 불러오는 중…</p>
    </div>
  );
}
