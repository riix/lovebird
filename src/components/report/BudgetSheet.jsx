import { useRef, useState } from 'react';
import BottomSheet from '../common/BottomSheet.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import Icon from '../layout/Icon.jsx';
import AmountField, { MAX_AMOUNT, parseAmount } from './AmountField.jsx';
import { formatAmountField, formatWonApprox } from '../../utils/currency.js';
import { friendlyMessage } from '../../utils/errors.js';

// 한 달 지출 예산 시트(DESIGN.md 3.25): 두 사람 칸으로 나눠 적고, 합이 함께 지출 예산이에요(12/21 사용자 '합산으로 처리').
// 두 사람 모두 두 칸을 다 고칠 수 있어요. 이번 달부터 적용되고 다음 달로 이어져요.
// 두 칸을 다 비우고 저장하거나 '지출 예산 없애기'를 누르면 이번 달부터 예산 없음.
// 참고(12/21 사용자): 지난달 쓴 돈과 그중 고정비·비고정비를 한 문장으로만 보여줘요.
const BudgetSheet = ({ month, budget, reference, members = [], onClose, onSave }) => {
  const monthName = `${Number(month.slice(5))}월`;
  // members: [{ id, name, tone: 'me'|'partner' }] — 나 먼저. 예전(칸 나눔 없는) 예산은 내 칸에 합계를 넣어 보여요.
  const initialFor = (member, index) => {
    if (!budget) return '';
    if (budget.memberAmounts) return budget.memberAmounts[member.id] ? formatAmountField(budget.memberAmounts[member.id]) : '';
    return index === 0 ? formatAmountField(budget.amount) : '';
  };
  const initial = Object.fromEntries(members.map((member, index) => [member.id, initialFor(member, index)]));
  const [values, setValues] = useState(initial);
  const changed = members.some((member) => values[member.id] !== initial[member.id]);
  const parsed = members.map((member) => [member.id, values[member.id] ? parseAmount(values[member.id]) : 0]);
  const total = parsed.reduce((sum, [, value]) => sum + (Number.isSafeInteger(value) ? value : 0), 0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const amountRef = useRef(null); // 첫 칸(나)
  const closeRef = useRef(null);

  const save = async (value) => {
    setSaving(true);
    setError('');
    try {
      await onSave(value);
      closeRef.current?.();
    } catch (err) {
      setError(friendlyMessage(err?.message) || '저장하지 못했어요.');
      setSaving(false);
    }
  };

  const submit = (event) => {
    event.preventDefault();
    if (!total) {
      if (budget) setConfirmRemove(true);
      else closeRef.current?.();
      return;
    }
    if (parsed.some(([, value]) => !Number.isSafeInteger(value) || value < 0)) { setError('금액을 입력해 주세요.'); return; }
    if (parsed.some(([, value]) => value > MAX_AMOUNT) || total > MAX_AMOUNT) { setError(`합계가 ${formatAmountField(MAX_AMOUNT)}원까지예요.`); return; }
    if (!changed) { closeRef.current?.(); return; }
    save(Object.fromEntries(parsed.filter(([, value]) => value > 0)));
  };

  return (
    <>
      <BottomSheet className="expense-sheet budget-sheet" labelledBy="budget-sheet-title" dismissible={!changed} closeRef={closeRef} onClose={onClose}>
        {(close) => <>
          <div className="sheet-heading">
            <h2 id="budget-sheet-title">한 달 지출 예산</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <form className="expense-form" onSubmit={submit}>
            <div className="month-sheet-body">
              <p className="budget-question">한 달에 얼마까지 쓸까요?</p>
              {members.map((member, index) => (
                <div key={member.id} className={`budget-member is-${member.tone}`}>
                  <AmountField
                    ref={index === 0 ? amountRef : undefined}
                    id={`budget-amount-${index}`}
                    label={<><i aria-hidden="true" />{member.name}</>}
                    value={values[member.id]}
                    onChange={(next) => { setValues((current) => ({ ...current, [member.id]: next })); setError(''); }}
                    autoFocus={index === 0}
                  />
                </div>
              ))}
              {members.length > 1 && (
                <div className="budget-total" aria-live="polite">
                  <span>합계 · 한 달 지출 예산</span>
                  <b>{formatAmountField(total) || 0}원</b>
                </div>
              )}
              <p className="budget-hint">{monthName}부터 이 금액이에요. 지난달은 그대로예요.</p>
              {reference?.last && (
                <p className="budget-reference-text">
                  지난달({Number(reference.last.month.slice(5))}월) 지출은 <b>{formatWonApprox(reference.last.total)}</b>이에요.
                  {reference.last.fixed > 0
                    ? <> 이 중 고정비가 <b>{formatWonApprox(reference.last.fixed)}</b>, 비고정비가 <b>{formatWonApprox(reference.last.variable)}</b>이에요.</>
                    : <> 고정비로 기록된 지출은 없었어요.</>}
                  {' '}참고해 주세요.
                </p>
              )}
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="expense-sheet-actions budget-actions">
                {budget && <button className="button-secondary" type="button" disabled={saving} onClick={() => setConfirmRemove(true)}>지출 예산 없애기</button>}
                <button className="button-primary" type="submit" disabled={saving}>{saving ? '저장 중…' : '저장'}</button>
              </div>
            </div>
          </form>
        </>}
      </BottomSheet>
      {confirmRemove && (
        <ConfirmDialog
          title={`${monthName}부터 지출 예산을 없앨까요?`}
          message="지난달 지출 예산은 그대로 남아요."
          confirmLabel="없애기"
          onCancel={() => setConfirmRemove(false)}
          onConfirm={() => { setConfirmRemove(false); save({}); }}
        />
      )}
    </>
  );
};

export default BudgetSheet;
