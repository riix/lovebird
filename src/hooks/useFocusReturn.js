import { useEffect, useState } from 'react';

// 시트·확인 창이 닫히면 열기 전에 누르던 버튼으로 포커스를 돌려줘요(키보드로 쓰던 자리를 잃지 않게).
// 안쪽 칸이 autoFocus로 먼저 포커스를 가져가기 전, 처음 그릴 때 연 버튼을 기억해요.
// 그 버튼이 사라졌으면(예: 지운 항목의 삭제 버튼) 그냥 둬요.
const useFocusReturn = () => {
  const [opener] = useState(() => document.activeElement);
  useEffect(() => () => {
    if (opener && opener !== document.body && opener.isConnected && typeof opener.focus === 'function') {
      opener.focus({ preventScroll: true });
    }
  }, [opener]);
};

export default useFocusReturn;
