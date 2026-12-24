import { useRef, useState } from 'react';
import AmountField from '../common/AmountField.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import Icon from '../layout/Icon.jsx';
import { formatAmountField, formatWonApprox } from '../../utils/currency.js';
import { friendlyMessage } from '../../utils/errors.js';
import { evaluateAmount, getAmountError, MAX_AMOUNT } from '../../utils/amountExpression.js';

// 한 달 지출 예산 시트(DESIGN.md 3.25): 두 사람 칸으로 나눠 적고, 합이 함께 지출 예산이에요(12/21 사용자 '합산으로 처리').
// 각자 자기 칸만 적고 고쳐요(12/21 사용자 '각자 작성하지만 기록은 내것만'). 상대 칸은 금액만 보여요.
// 이번 달부터 적용되고 다음 달로 이어져요. 내 칸을 비우면 내 몫만 빠지고, 두 칸이 모두 비면 예산 없음.
// 참고(12/21 사용자): 지난달 쓴 돈과 그중 고정비·비고정비를 한 문장으로만 보여줘요.
const BudgetSheet = ({ month, budget, reference, members = [], onClose, onSave }) => {
  const monthName = `${Number(month.slice(5))}월`;
  // members: [{ id, name, tone: 'me'|'partner' }] — 나 먼저. 칸을 나누기 전 예산(합계 하나)은 정한 사람 칸으로 봐요(DB와 같음).
  const amountOf = (id) => {
    if (!budget) return 0;
    if (budget.memberAmounts) return budget.memberAmounts[id] || 0;
    return budget.updatedBy === id ? budget.amount : 0;
  };
  const [mine, ...others] = members;
  const initial = mine ? formatAmountField(amountOf(mine.id)) : '';
  const [amount, setAmount] = useState(initial);
  const changed = amount !== initial;
  const myValue = evaluateAmount(amount); // 빈칸은 0, 계산할 수 없는 식은 null
  const amountError = amount ? getAmountError(myValue) : '';
  const othersTotal = others.reduce((sum, member) => sum + amountOf(member.id), 0);
  const total = othersTotal + (amountError ? 0 : myValue);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const closeRef = useRef(null);
  const amountRef = useRef(null);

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
    if (!changed) { closeRef.current?.(); return; }
    if (amountError) { amountRef.current.warn(amountError); return; }
    if (total > MAX_AMOUNT) { amountRef.current.warn(`합계가 ${formatAmountField(MAX_AMOUNT)}원까지예요.`); return; }
    // 내 칸을 비워 예산이 아예 없어지면 한 번 물어봐요.
    if (!myValue && !othersTotal && budget) { setConfirmRemove(true); return; }
    save(myValue || null);
  };

  return (
    <>
      <BottomSheet className="expense-sheet budget-sheet is-narrow" labelledBy="budget-sheet-title" dismissible={!changed} closeRef={closeRef} onClose={onClose}>
        {(close) => <>
          <div className="sheet-heading">
            <h2 id="budget-sheet-title">한 달 지출 예산</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <form className="expense-form" onSubmit={submit}>
            <div className="month-sheet-body">
              <p className="budget-question">한 달에 얼마까지 쓸까요?</p>
              {mine && (
                <div className="budget-member is-me">
                  <AmountField
                    ref={amountRef}
                    id="budget-amount"
                    label={<><i aria-hidden="true" />{mine.name}</>}
                    value={amount}
                    onChange={(next) => { setAmount(next); setError(''); }}
                    autoFocus
                  />
                </div>
              )}
              {others.map((member) => (
                <div key={member.id} className={`budget-member budget-member-readonly is-${member.tone}`}>
                  <span className="field-label"><i aria-hidden="true" />{member.name}</span>
                  <b>{amountOf(member.id) ? `${formatAmountField(amountOf(member.id))}원` : '아직 안 적었어요'}</b>
                  <small>{member.name}님이 적어요</small>
                </div>
              ))}
              {members.length > 1 && (
                <div className="budget-total" aria-live="polite">
                  <span>합계 · 한 달 지출 예산</span>
                  <b>{formatAmountField(total) || 0}원</b>
                </div>
              )}
              <p className="budget-hint">{monthName}부터 이 금액이고, 다음 달로 이어져요. 지난달은 그대로예요.</p>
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
                <button className="button-primary" type="submit" disabled={saving}>{saving ? '저장 중…' : '저장'}</button>
              </div>
            </div>
          </form>
        </>}
      </BottomSheet>
      {confirmRemove && (
        <ConfirmDialog
          title={`${monthName}부터 지출 예산을 지울까요?`}
          message="지난달 지출 예산은 그대로 남아요."
          confirmLabel="지우기"
          onCancel={() => setConfirmRemove(false)}
          onConfirm={() => { setConfirmRemove(false); save(null); }}
        />
      )}
    </>
  );
};

export default BudgetSheet;
