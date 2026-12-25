// 손가락을 따라 움직이는 화면(시트 끌어 닫기, 달력 넘기기)에 쓰는 작은 물리 도구 모음.
// 애플 디자인 스킬(.claude/skills/apple-design)의 원칙을 따라요:
// - 스프링은 '지금 화면에 보이는 값'에서 출발하고, 손을 뗀 순간의 속도를 이어받아요.
// - 손을 뗀 위치가 아니라 '속도로 내다본 위치'로 넘길지·돌아갈지 정해요.
// - 끝에 닿으면 딱 멈추지 않고 점점 덜 따라오게(고무줄) 해요.

export const prefersReducedMotion = () => Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

// 스프링 값(애플 방식): damping 1 = 튕김 없음, 0.8 = 살짝 튕김(손으로 던졌을 때만). response = 목표에 닿는 빠르기(초).
export const SPRING = {
  default: { damping: 1, response: 0.35 }, // 눌러서 열고 닫기
  dismiss: { damping: 1, response: 0.3 }, // 끌어서 닫기·넘기기(속도 이어받음)
  settle: { damping: 0.8, response: 0.3 }, // 끌다 놓았는데 제자리로 돌아갈 때
  indicator: { damping: 0.78, response: 0.4 }, // 탭 캡슐이 다른 탭으로 옮겨 갈 때(살짝 튕김, 사용자 요청 '스프링처럼')
  // 쫀득한 탭 캡슐(사용자 요청 '늘어났다 줄었다'): 가는 쪽 끝이 먼저 쭉 늘어나고, 뒤쪽 끝이 늦게 따라와 줄어들어요.
  indicatorLead: { damping: 0.7, response: 0.3 }, // 앞쪽 끝: 빠르고 도착 때 살짝 넘었다 돌아옴
  indicatorTrail: { damping: 0.9, response: 0.48 }, // 뒤쪽 끝: 한 박자 늦게, 거의 안 튕김
  grow: { damping: 0.72, response: 0.55 }, // 막대 그래프가 자라날 때(살짝 넘었다 돌아옴)
};

// from → to 스프링. velocity는 px/s(손가락 속도 그대로). 멈추려면 반환된 함수를 불러요.
// 멈춘 시점의 값은 onUpdate로 마지막에 받은 값이 곧 '화면에 보이는 값'이에요.
export const animateSpring = ({ from, to, velocity = 0, damping = 1, response = 0.35, onUpdate, onComplete }) => {
  const omega = (2 * Math.PI) / response;
  const stiffness = omega * omega;
  const friction = 2 * damping * omega;
  let x = from;
  let v = velocity;
  let last = performance.now();
  let frame = 0;
  const step = (now) => {
    const dt = Math.min(0.064, (now - last) / 1000);
    last = now;
    const steps = Math.max(1, Math.ceil(dt / 0.004));
    const h = dt / steps;
    for (let i = 0; i < steps; i += 1) {
      const a = -stiffness * (x - to) - friction * v;
      v += a * h;
      x += v * h;
    }
    if (Math.abs(v) < 4 && Math.abs(x - to) < 0.4) {
      onUpdate(to);
      onComplete?.();
      return;
    }
    onUpdate(x);
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
};

// 놓은 속도로 멈출 곳 내다보기(스크롤 감속과 같은 식). 0.998 = 보통 스크롤, 0.99 = 더 빨리 멈춤.
export const project = (velocity, decelerationRate = 0.998) => ((velocity / 1000) * decelerationRate) / (1 - decelerationRate);

// 경계를 넘어 끈 만큼(overshoot)보다 덜 따라오게. dimension = 요소 크기.
export const rubberband = (overshoot, dimension, constant = 0.55) => (
  (overshoot * dimension * constant) / (dimension + constant * Math.abs(overshoot))
);

// 최근 포인터 위치로 속도(px/s) 구하기. 마지막 100ms 안의 기록만 봐요.
export const createVelocityTracker = () => {
  let samples = [];
  return {
    reset() { samples = []; },
    add(value, time = performance.now()) {
      samples.push({ value, time });
      samples = samples.filter((sample) => time - sample.time <= 100);
    },
    velocity() {
      if (samples.length < 2) return 0;
      const first = samples[0];
      const last = samples[samples.length - 1];
      const dt = (last.time - first.time) / 1000;
      return dt > 0 ? (last.value - first.value) / dt : 0;
    },
  };
};

// 미니앱 '초기화'(DESIGN.md 3.19): 입력 칸이 살짝 흐려졌다가 다시 차올라요. 페이드라 모션 줄이기에서도 그대로 써요.
export const fadeReset = (node) => {
  node?.animate?.([{ opacity: 1 }, { opacity: 0.2, offset: 0.35 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' });
};

// 지운 항목이 눈앞에서 사라지기(DESIGN.md 3.6): 그 자리에서 옅어지며 살짝 줄어들고(.18초),
// 이어서 높이가 접혀 아래 항목들이 부드럽게 올라와 빈자리를 채워요(.28초). 끝나면 resolve.
// 모션 줄이기면 접힘 없이 .2초 페이드만. 끝난 모습을 유지(fill: forwards)해 목록에서 빠질 때 다시 깜빡이지 않아요.
export const collapseOut = async (node) => {
  if (!node?.animate) return;
  if (prefersReducedMotion()) {
    await node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
    return;
  }
  await node.animate(
    [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.96)' }],
    { duration: 180, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' },
  ).finished.catch(() => {});
  const style = getComputedStyle(node);
  node.style.overflow = 'hidden';
  await node.animate(
    [
      { height: `${node.offsetHeight}px`, minHeight: '0px', paddingTop: style.paddingTop, paddingBottom: style.paddingBottom, borderTopWidth: style.borderTopWidth },
      { height: '0px', minHeight: '0px', paddingTop: '0px', paddingBottom: '0px', borderTopWidth: '0px' },
    ],
    { duration: 280, easing: 'cubic-bezier(.22, .7, .25, 1)', fill: 'forwards' },
  ).finished.catch(() => {});
};

// 새로 기록한 항목 강조(DESIGN.md 3.6): 옅은 초록 바탕이 잠깐 비쳤다가 원래대로 돌아와요(1.6초). 페이드라 모션 줄이기에서도 그대로.
export const flashHighlight = (node) => {
  if (!node?.animate) return;
  // 항목은 좌우 여백이 없어서, 같은 색 그림자를 8px 퍼뜨려 글자 둘레에 여유를 줘요.
  const soft = getComputedStyle(node).getPropertyValue('--color-primary-soft').trim() || '#e0efe9';
  const clear = 'rgba(224, 239, 233, 0)';
  const lit = { backgroundColor: soft, boxShadow: `0 0 0 8px ${soft}` };
  node.animate(
    [
      { backgroundColor: clear, boxShadow: `0 0 0 8px ${clear}`, borderRadius: '8px' },
      { ...lit, borderRadius: '8px', offset: 0.15 },
      { ...lit, borderRadius: '8px', offset: 0.55 },
      { backgroundColor: clear, boxShadow: `0 0 0 8px ${clear}`, borderRadius: '8px' },
    ],
    { duration: 1600, easing: 'ease-out' },
  );
};
