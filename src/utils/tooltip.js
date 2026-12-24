import { isUsingKeyboard } from '../hooks/useFocusReturn.js';

// PC 툴팁(DESIGN.md 3.28). 화면에는 하나만 있고(TooltipLayer, App에서 한 번), 붙일 곳에는 {...tip(내용)}만 써요.
// 내용은 글자·JSX, 또는 (요소) => 내용 함수(보일 때만 계산). 내용이 비면 안 떠요.
// 마우스나 키보드 포커스가 .3초 머물 때. 손가락이나 마우스 없는 기기에서는 안 떠요.
const SHOW_DELAY_MS = 300;
const WARM_MS = 200; // 하나를 보다가 옆으로 옮기면 기다리지 않고 바로 이어서 보여요

let render = () => {};
let timer = 0;
let anchor = null; // 떠 있거나 뜨기를 기다리는 요소
let visible = false;
let hiddenAt = 0;
let byFocus = false;

export const onTooltipChange = (listener) => { render = listener; return () => { render = () => {}; }; };

export const hideTooltip = () => {
  window.clearTimeout(timer);
  anchor = null;
  if (!visible) return;
  visible = false;
  hiddenAt = Date.now();
  render(null);
};

// 키보드로 옮기면 그 자리로 화면이 스크롤되기도 해요. 그 스크롤에는 뜨기를 기다리던 것을 취소하지 않아요.
export const hideOnScroll = () => { if (visible || !byFocus) hideTooltip(); };

const request = (node, content, focused = false) => {
  if (!window.matchMedia?.('(hover: hover)').matches) return;
  hideTooltip();
  anchor = node;
  byFocus = focused;
  timer = window.setTimeout(() => {
    const value = node.isConnected && (typeof content === 'function' ? content(node) : content);
    if (!value) { anchor = null; return; }
    visible = true;
    render({ anchor: node, content: value });
  }, !focused && Date.now() - hiddenAt < WARM_MS ? 0 : SHOW_DELAY_MS);
};
const leave = (event) => { if (anchor === event.currentTarget) hideTooltip(); };

export const tip = (content) => ({
  // 버튼을 누른 채 지나가는 중(달력 끌기 등)이면 띄우지 않아요.
  onPointerEnter: (event) => { if (event.pointerType === 'mouse' && !event.buttons) request(event.currentTarget, content); },
  onPointerLeave: leave,
  onFocus: (event) => { if (isUsingKeyboard()) request(event.currentTarget, content, true); },
  onBlur: leave,
});

// 자리가 모자라 '…'로 잘렸을 때만 전체 글자를 보여줘요.
export const tipWhenCut = (text) => tip((node) => (node.scrollWidth > node.clientWidth ? text : null));
