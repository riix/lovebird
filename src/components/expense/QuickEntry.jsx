import { useEffect, useRef, useState } from 'react';
import AmountField from '../common/AmountField.jsx';
import Icon from '../layout/Icon.jsx';
import CategoryPicker from './CategoryPicker.jsx';
import { isUsingKeyboard } from '../../hooks/useFocusReturn.js';
import { evaluateAmount, getAmountError } from '../../utils/amountExpression.js';
import { friendlyMessage } from '../../utils/errors.js';
import { prefersReducedMotion } from '../../utils/motion.js';

const EDGE = 12;

// 키보드와 아래에 떠 있는 것(하단 메뉴·지출 추가 버튼)에 가리지 않고 보이는 위아래 끝. rect와 가로로 겹치는 것만 봐요.
const getVisibleRange = (rect) => {
  const view = window.visualViewport;
  const viewTop = view?.offsetTop ?? 0;
  const floating = [...document.querySelectorAll('.mobile-nav, .add-expense')]
    .map((node) => node.getBoundingClientRect())
    .filter((box) => box.height && box.left < rect.right && box.right > rect.left);
  return { viewTop, viewBottom: Math.min(viewTop + (view?.height ?? window.innerHeight), ...floating.map((box) => box.top)) };
};
const scrollDown = (top) => window.scrollBy({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });

// 대시보드 빠른 입력(DESIGN.md 3.37): 금액을 적으면 카테고리와 '추가하기'가 펼쳐지고, 고른 뒤 '추가하기'를 눌러야 오늘 날짜로 기록해요.
// onSave({ amount, category }): 기록하기. onDetail(amount, category, clear): 적은 금액과 고른 카테고리 그대로 지출 추가하기 창 열기(기록하면 clear를 불러 이 칸을 비워요).
const QuickEntry = ({ onSave, onDetail }) => {
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(''); // 고른 카테고리(처음엔 없음)
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const section = useRef(null);
  const amountRef = useRef(null);
  const busy = useRef(false); // 빠르게 두 번 눌러도 한 번만 기록해요
  const open = amount !== '';

  const change = (value) => { if (busy.current) return; setAmount(value); if (value === '') setCategory(''); setError(''); };
  const pick = (id) => { if (busy.current) return; setCategory(id); setError(''); };

  // 펼쳐질 카테고리가 키보드나 아래에 떠 있는 것(하단 메뉴·지출 추가 버튼)에 가리면, 카드 윗부분이 화면을 벗어나지 않는 만큼만 올려요.
  useEffect(() => {
    if (!open) return;
    const body = section.current.querySelector('.quick-entry-body');
    const card = section.current.getBoundingClientRect();
    const { viewTop, viewBottom } = getVisibleRange(card);
    const hidden = card.bottom - body.offsetHeight + body.firstElementChild.scrollHeight + EDGE - viewBottom;
    const room = card.top - viewTop - EDGE;
    if (hidden > 0 && room > 0) scrollDown(Math.min(hidden, room));
  }, [open]);

  // 카테고리를 고르면 다음에 누를 '추가하기'가 가려지지 않게 올려요.
  useEffect(() => {
    if (!category) return;
    const button = section.current.querySelector('.quick-entry-actions').getBoundingClientRect();
    const hidden = button.bottom + EDGE - getVisibleRange(button).viewBottom;
    if (hidden > 0) scrollDown(hidden);
  }, [category]);

  // 저장할 수 있는 금액이면 그 값을, 아니면 금액 칸 아래에 이유를 알리고 null
  const readAmount = () => {
    const value = evaluateAmount(amount);
    const problem = getAmountError(value);
    if (!problem) return value;
    amountRef.current.warn(problem);
    return null;
  };

  const save = async () => {
    if (busy.current) return;
    const value = readAmount();
    if (value === null) return;
    if (!category) { setError('카테고리를 골라 주세요.'); return; }
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await onSave({ amount: value, category });
      setAmount('');
      setCategory('');
      if (isUsingKeyboard()) section.current?.querySelector('input')?.focus(); // 키보드로 이어서 적을 수 있게
    } catch (err) {
      setError(friendlyMessage(err?.message) || '저장하지 못했어요.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  const openDetail = () => {
    if (busy.current) return;
    const value = readAmount();
    if (value !== null) onDetail(value, category || null, () => change(''));
  };

  // Enter로는 기록하지 않아요: 카테고리를 고르기 전이면 첫 카테고리로, 골랐으면 '추가하기'로 옮겨가요.
  const goNext = (event) => {
    event.preventDefault();
    if (open) section.current.querySelector(category ? '.quick-entry-actions button' : '.category-choice').focus();
  };

  return (
    <section className={`quick-entry${open ? ' is-open' : ''}`} aria-label="빠른 입력" ref={section}>
      <form onSubmit={goNext}>
        <AmountField
          ref={amountRef}
          id="quick-amount"
          label="오늘 얼마 썼어요?"
          value={amount}
          onChange={change}
          headAction={open && <button type="button" className="text-link" onClick={openDetail} aria-haspopup="dialog">자세히<Icon name="chevronRight" size={14} strokeWidth={2.2} /></button>}
        />
        <div className="quick-entry-body"><div>
          <p className="quick-entry-note" id="quick-category-label">카테고리</p>
          <CategoryPicker labelledBy="quick-category-label" value={category} onPick={pick} />
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="quick-entry-actions"><button type="button" className="button-primary" disabled={saving} onClick={save}>{saving ? '저장 중…' : '추가하기'}</button></div>
        </div></div>
      </form>
    </section>
  );
};

export default QuickEntry;
