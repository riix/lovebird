import useSlidingPill from '../../hooks/useSlidingPill.js';
import { onRovingKeyDown, rovingTabIndex } from '../../utils/rovingFocus.js';

// 목록 정렬: '최신순 · 오래된순 · 금액순'처럼 작은 글자 버튼(고른 것만 진하게). DESIGN.md 3.17.
// options: [{ value, label }]. 고른 정렬은 화면을 떠나면 처음 값으로 돌아가요(저장하지 않아요).
// 고른 정렬 뒤에는 옅은 캡슐이 깔리고, 다른 정렬을 고르면 캡슐이 스프링처럼 미끄러져 가요.
const SortTabs = ({ options, value, onChange, label = '정렬' }) => {
  const { containerRef, pillRef } = useSlidingPill({ target: '.is-active', deps: [value, options.length] });
  return <div className="sort-tabs" role="radiogroup" aria-label={label} ref={containerRef} onKeyDown={onRovingKeyDown}>
    <span className="tab-pill" ref={pillRef} aria-hidden="true" />
    {options.map((option) => (
      <button key={option.value} type="button" role="radio" aria-checked={value === option.value} tabIndex={rovingTabIndex(value === option.value)} className={value === option.value ? 'is-active' : ''} onClick={() => onChange(option.value)}>
        {option.label}
      </button>
    ))}
  </div>;
};

export default SortTabs;
