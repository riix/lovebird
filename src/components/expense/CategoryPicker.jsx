import { Fragment } from 'react';
import { categories } from '../../constants/categories.js';
import CategoryIcon from './CategoryIcon.jsx';

// 카테고리 4칸 격자: 지출 기록 창과 대시보드 빠른 입력이 함께 써요. 아직 고르지 않았으면 value는 빈 글자예요.
const CategoryPicker = ({ labelledBy, value, onPick }) => (
  <div className="category-picker" role="group" aria-labelledby={labelledBy}>
    {categories.map((item) => (
      <button
        className={`category-choice${value === item.id ? ' is-selected' : ''}`}
        key={item.id}
        type="button"
        aria-pressed={value === item.id}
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
