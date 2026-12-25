import { useMemo } from 'react';
import Collapse from '../tools/Collapse.jsx';
import { GIFT_PERSON_MAX, getSubcategories, isGift } from '../../constants/subcategories.js';

// 종류 칸(DESIGN.md 3.35): 종류가 있는 카테고리를 골랐을 때만 카테고리 아래에 나와요. 경조사를 고르면 '누구' 칸이 이어져요. 모두 선택이에요.
// history의 이름을 '누구' 칸에서 골라 적을 수 있어요(같은 사람이 다른 이름으로 나뉘지 않게).
const SubcategoryFields = ({ appear, category, repeat, value, person, onChange, onPersonChange, history }) => {
  const people = useMemo(() => [...new Set(history.map((expense) => expense.gift?.person).filter(Boolean))], [history]);
  return (
    <Collapse className="subcategory-fields" appear={appear}>
      <div className="field-label" id="expense-subcategory-label">종류 <span>선택</span></div>
      <div className="split-chips" role="group" aria-labelledby="expense-subcategory-label">
        {getSubcategories(category, repeat).map((item) => (
          <button key={item.id} type="button" className={`split-chip${value === item.id ? ' is-on' : ''}`} aria-pressed={value === item.id} onClick={() => onChange(value === item.id ? '' : item.id)}>{item.label}</button>
        ))}
      </div>
      {isGift(category, value) && (
        <>
          <label className="field-label" htmlFor="expense-gift-person">누구 <span>선택</span></label>
          <input className="text-input" id="expense-gift-person" maxLength={GIFT_PERSON_MAX} placeholder="친구 홍길동 2" value={person} autoComplete="off" list="expense-gift-people" onChange={(event) => onPersonChange(event.target.value)} />
          <datalist id="expense-gift-people">{people.map((name) => <option key={name} value={name} />)}</datalist>
        </>
      )}
    </Collapse>
  );
};

export default SubcategoryFields;
