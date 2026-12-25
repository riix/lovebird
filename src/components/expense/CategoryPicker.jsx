import { Fragment } from 'react';
import { categories } from '../../constants/categories.js';
import CategoryIcon from './CategoryIcon.jsx';

// 카테고리 4칸 격자: 지출 기록 창(고르기)과 대시보드 빠른 입력(누르면 바로 기록)이 함께 써요.
// value를 주지 않으면 고르는 칸이 아니라 누르는 버튼이라 '눌림' 상태를 읽어 주지 않아요.
const CategoryPicker = ({ labelledBy, value, onPick }) => (
  <div className="category-picker" role="group" aria-labelledby={labelledBy}>
    {categories.map((item) => (
      <button
        className={`category-choice${value === item.id ? ' is-selected' : ''}`}
        key={item.id}
        type="button"
        aria-pressed={value === undefined ? undefined : value === item.id}
        onClick={() => onPick(item.id)}
        style={{ '--category-color': item.color }}
      >
        <span className="category-choice-icon"><CategoryIcon name={item.icon} /></span>
        <span>{item.label.split('·').map((part, index) => <Fragment key={part}>{index > 0 && <>·<wbr /></>}{part}</Fragment>)}</span>
      </button>
    ))}
  </div>
);

export default CategoryPicker;
