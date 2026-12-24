import { useEffect, useState } from 'react';

// 마지막 입력이 키보드였는지(Tab·Enter 등). 손가락·마우스로 누르면 false.
let usingKeyboard = false;
if (typeof window !== 'undefined') {
  window.addEventListener('keydown', (event) => { if (!event.metaKey && !event.altKey && !event.ctrlKey) usingKeyboard = true; }, true);
  window.addEventListener('pointerdown', () => { usingKeyboard = false; }, true);
}
export const isUsingKeyboard = () => usingKeyboard;

// 버튼이 아닌 곳(화면 제목, 지출 한 줄)에 포커스를 줘요. Tab 순서에는 넣지 않아요.
export const focusStatic = (node) => {
  if (!node?.isConnected) return;
  node.tabIndex = -1;
  node.focus({ preventScroll: true });
};

// 시트·확인 창을 키보드로 열었을 때만, 닫히면 열기 전에 누르던 버튼으로 포커스를 돌려줘요(키보드로 쓰던 자리를 잃지 않게).
// 손가락·마우스로 열었으면 아무것도 하지 않아요(휴대폰에서 포커스가 스크롤·눌림 표시를 건드리지 않게).
// 안쪽 칸이 autoFocus로 먼저 포커스를 가져가기 전, 처음 그릴 때 연 버튼을 기억해요. 그 버튼이 사라졌으면 그냥 둬요.
const useFocusReturn = () => {
  const [opener] = useState(() => (usingKeyboard ? document.activeElement : null));
  useEffect(() => () => {
    if (opener && opener !== document.body && opener.isConnected && typeof opener.focus === 'function') {
      opener.focus({ preventScroll: true });
    }
  }, [opener]);
};

export default useFocusReturn;
