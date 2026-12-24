import { useMemo } from 'react';
import Collapse from '../tools/Collapse.jsx';
import { GIFT_PERSON_MAX, giftKinds } from '../../constants/gifts.js';

// 경조사 칸(DESIGN.md 3.35): '경조사·기부·후원'을 골랐을 때만 카테고리 아래에 나와요. 종류를 고르면 '누구' 칸이 이어져요. 모두 선택이에요.
// history의 이름을 '누구' 칸에서 골라 적을 수 있어요(같은 사람이 다른 이름으로 나뉘지 않게).
const GiftFields = ({ appear, kind, person, onKindChange, onPersonChange, history }) => {
  const people = useMemo(() => [...new Set(history.map((expense) => expense.gift?.person).filter(Boolean))], [history]);
  return (
    <Collapse className="gift-fields" appear={appear}>
      <div className="field-label" id="expense-gift-label">어떤 일인가요? <span>선택</span></div>
      <div className="split-chips" role="group" aria-labelledby="expense-gift-label">
        {giftKinds.map((item) => (
          <button key={item.id} type="button" className={`split-chip${kind === item.id ? ' is-on' : ''}`} aria-pressed={kind === item.id} onClick={() => onKindChange(kind === item.id ? '' : item.id)}>{item.label}</button>
        ))}
      </div>
      {kind && (
        <>
          <label className="field-label" htmlFor="expense-gift-person">누구 <span>선택</span></label>
          <input className="text-input" id="expense-gift-person" maxLength={GIFT_PERSON_MAX} placeholder="예: 김민수" value={person} autoComplete="off" list="expense-gift-people" onChange={(event) => onPersonChange(event.target.value)} />
          <datalist id="expense-gift-people">{people.map((name) => <option key={name} value={name} />)}</datalist>
        </>
      )}
    </Collapse>
  );
};

export default GiftFields;
