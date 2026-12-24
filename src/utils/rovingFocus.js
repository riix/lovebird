// 하나만 고르는 묶음(role="radiogroup"·"tablist"): 방향키로 옆 것을 고르고, Tab은 고른 것에만 멈춰요(DESIGN.md 3.32).
// 묶음에 onKeyDown={onRovingKeyDown}, 안의 버튼에 tabIndex={rovingTabIndex(고른 것인지)}를 붙여요.
const STEPS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

export const rovingTabIndex = (selected) => (selected ? 0 : -1);

export const onRovingKeyDown = (event) => {
  // Shift+방향키는 화면 순서 바꾸기(3.27)
  if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
  const items = [...event.currentTarget.querySelectorAll('[role="radio"]:not(:disabled), [role="tab"]:not(:disabled)')];
  const index = items.indexOf(event.target);
  if (index < 0) return;
  const next = event.key === 'Home' ? 0
    : event.key === 'End' ? items.length - 1
    : STEPS[event.key] ? (index + STEPS[event.key] + items.length) % items.length : null;
  if (next === null) return;
  event.preventDefault();
  items[next].focus();
  if (next !== index) items[next].click();
};
