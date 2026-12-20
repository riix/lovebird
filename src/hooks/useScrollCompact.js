import { useEffect, useState } from 'react';

// 떠 있는 '지출 기록' 버튼: 화면 위쪽에선 글자까지 보이고, 아래로 내려 읽기 시작하면 + 동그라미로 줄어요.
// 위로 조금이라도 올리면 다시 글자가 나와요(어디서든 바로 기록할 수 있게).
const TOP_ZONE = 80;
const MIN_DELTA = 8;

const useScrollCompact = () => {
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (y <= TOP_ZONE) setCompact(false);
      else if (y - lastY > MIN_DELTA) setCompact(true);
      else if (lastY - y > MIN_DELTA) setCompact(false);
      else return;
      lastY = y;
    };
    const onScroll = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); if (frame) window.cancelAnimationFrame(frame); };
  }, []);
  return compact;
};

export default useScrollCompact;
