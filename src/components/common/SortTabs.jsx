// 목록 정렬: '최신순 · 오래된순 · 고액순'처럼 작은 글자 버튼(고른 것만 진하게). DESIGN.md 3.17.
// options: [{ value, label }]. 고른 정렬은 화면을 떠나면 처음 값으로 돌아가요(저장하지 않아요).
const SortTabs = ({ options, value, onChange, label = '정렬' }) => (
  <div className="sort-tabs" role="radiogroup" aria-label={label}>
    {options.map((option) => (
      <button key={option.value} type="button" role="radio" aria-checked={value === option.value} className={value === option.value ? 'is-active' : ''} onClick={() => onChange(option.value)}>
        {option.label}
      </button>
    ))}
  </div>
);

export default SortTabs;
