import { useEffect, useRef, useState } from 'react';
import AmountField from '../common/AmountField.jsx';
import Icon from '../layout/Icon.jsx';
import CategoryPicker from './CategoryPicker.jsx';
import { isUsingKeyboard } from '../../hooks/useFocusReturn.js';
import { evaluateAmount, getAmountError } from '../../utils/amountExpression.js';
import { friendlyMessage } from '../../utils/errors.js';
import { prefersReducedMotion } from '../../utils/motion.js';

const EDGE = 12;

// 대시보드 빠른 입력(DESIGN.md 3.37): 금액을 적으면 카테고리가 펼쳐지고, 하나를 누르면 오늘 날짜로 바로 기록해요.
// onSave({ amount, category }): 기록하기. onDetail(amount, clear): 적은 금액 그대로 지출 추가하기 창 열기(기록하면 clear를 불러 이 칸을 비워요).
const QuickEntry = ({ onSave, onDetail }) => {
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(null); // 기록하는 중인 카테고리
  const [error, setError] = useState('');
  const section = useRef(null);
  const amountRef = useRef(null);
  const busy = useRef(false); // 빠르게 두 번 눌러도 한 번만 기록해요
  const open = amount !== '';

  const change = (value) => { if (busy.current) return; setAmount(value); setError(''); };

  // 펼쳐질 카테고리가 키보드나 아래에 떠 있는 것(하단 메뉴·지출 추가 버튼)에 가리면, 카드 윗부분이 화면을 벗어나지 않는 만큼만 올려요.
  useEffect(() => {
    if (!open) return;
    const body = section.current.querySelector('.quick-entry-body');
    const card = section.current.getBoundingClientRect();
    const view = window.visualViewport;
    const viewTop = view?.offsetTop ?? 0;
    const floating = [...document.querySelectorAll('.mobile-nav, .add-expense')]
      .map((node) => node.getBoundingClientRect())
      .filter((rect) => rect.height && rect.left < card.right && rect.right > card.left);
    const viewBottom = Math.min(viewTop + (view?.height ?? window.innerHeight), ...floating.map((rect) => rect.top));
    const hidden = card.bottom - body.offsetHeight + body.firstElementChild.scrollHeight + EDGE - viewBottom;
    const room = card.top - viewTop - EDGE;
    if (hidden > 0 && room > 0) window.scrollBy({ top: Math.min(hidden, room), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }, [open]);

  // 저장할 수 있는 금액이면 그 값을, 아니면 금액 칸 아래에 이유를 알리고 null
  const readAmount = () => {
    const value = evaluateAmount(amount);
    const problem = getAmountError(value);
    if (!problem) return value;
    amountRef.current.warn(problem);
    return null;
  };

  const save = async (category) => {
    if (busy.current) return;
    const value = readAmount();
    if (value === null) return;
    busy.current = true;
    setSaving(category);
    setError('');
    try {
      await onSave({ amount: value, category });
      setAmount('');
      if (isUsingKeyboard()) section.current?.querySelector('input')?.focus(); // 키보드로 이어서 적을 수 있게
    } catch (err) {
      setError(friendlyMessage(err?.message) || '저장하지 못했어요.');
    } finally {
      busy.current = false;
      setSaving(null);
    }
  };

  const openDetail = () => {
    if (busy.current) return;
    const value = readAmount();
    if (value !== null) onDetail(value, () => change(''));
  };

  // Enter를 누르면 첫 카테고리로 옮겨가요.
  const goToCategories = (event) => {
    event.preventDefault();
    if (open) section.current.querySelector('.category-choice').focus();
  };

  return (
    <section className={`quick-entry${open ? ' is-open' : ''}`} aria-label="빠른 입력" ref={section}>
      <form onSubmit={goToCategories}>
        <AmountField
          ref={amountRef}
          id="quick-amount"
          label="얼마 썼어요?"
          value={amount}
          onChange={change}
          headAction={open && <button type="button" className="text-link" onClick={openDetail} aria-haspopup="dialog">자세히<Icon name="chevronRight" size={14} strokeWidth={2.2} /></button>}
        />
        <div className="quick-entry-body"><div>
          <p className="quick-entry-note" id="quick-category-label">카테고리를 누르면 오늘 날짜로 바로 기록돼요</p>
          <CategoryPicker labelledBy="quick-category-label" value={saving || undefined} onPick={save} />
          {error && <p className="form-error" role="alert">{error}</p>}
        </div></div>
      </form>
    </section>
  );
};

export default QuickEntry;
