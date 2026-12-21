import { useRef, useState } from 'react';
import BottomSheet from '../common/BottomSheet.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import Icon from '../layout/Icon.jsx';
import AmountField, { MAX_AMOUNT, parseAmount } from './AmountField.jsx';
import { formatAmountField, formatWonApprox } from '../../utils/currency.js';
import { friendlyMessage } from '../../utils/errors.js';

// 한 달 지출 예산 시트(DESIGN.md 3.25): 금액 하나만. 이번 달부터 적용되고 다음 달로 이어져요.
// 비우고 저장하거나 '지출 예산 없애기'를 누르면 이번 달부터 예산 없음.
// 참고(12/21 사용자): 지난 3개월 평균·달마다 쓴 돈·고정 지출·말일까지 예상. 누르면 만 원 단위로 금액 칸에 넣어요.
const roundMan = (amount) => Math.max(10000, Math.round(amount / 10000) * 10000);

const BudgetSheet = ({ month, budget, reference, onClose, onSave }) => {
  const monthName = `${Number(month.slice(5))}월`;
  const initial = budget ? formatAmountField(budget.amount) : '';
  const [amount, setAmount] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(false);
  const amountRef = useRef(null);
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

  const pick = (value) => {
    setAmount(formatAmountField(roundMan(value)));
    setError('');
  };
  const refRows = reference ? [
    reference.average != null && { key: 'average', label: `지난 ${reference.months.length}개월 평균`, amount: reference.average },
    reference.fixed != null && { key: 'fixed', label: '매달 나가는 고정 지출', amount: reference.fixed },
    reference.forecast != null && { key: 'forecast', label: `${monthName} 말일까지 쓸 돈 예상`, amount: reference.forecast },
  ].filter(Boolean) : [];

  const submit = (event) => {
    event.preventDefault();
    if (!amount) {
      if (budget) setConfirmRemove(true);
      else closeRef.current?.();
      return;
    }
    const value = parseAmount(amount);
    if (!Number.isSafeInteger(value) || value < 1) { setError('금액을 입력해 주세요.'); return; }
    if (value > MAX_AMOUNT) { setError(`${formatAmountField(MAX_AMOUNT)}원까지 입력할 수 있어요.`); return; }
    if (amount === initial) { closeRef.current?.(); return; }
    save(value);
  };

  return (
    <>
      <BottomSheet className="expense-sheet budget-sheet" labelledBy="budget-sheet-title" dismissible={amount === initial} closeRef={closeRef} onClose={onClose}>
        {(close) => <>
          <div className="sheet-heading">
            <h2 id="budget-sheet-title">한 달 지출 예산</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <form className="expense-form" onSubmit={submit}>
            <div className="month-sheet-body">
              <AmountField ref={amountRef} id="budget-amount" label="한 달에 얼마까지 쓸까요?" value={amount} onChange={setAmount} autoFocus />
              <p className="budget-hint">{monthName}부터 이 금액이에요. 지난달은 그대로예요.</p>
              {reference?.hasAny && (
                <section className="budget-reference" aria-labelledby="budget-reference-title">
                  <h3 id="budget-reference-title">참고 <span>누르면 금액 칸에 넣어요</span></h3>
                  {reference.months.length > 0 && (
                    <div className="budget-reference-months" role="group" aria-label="달마다 쓴 돈">
                      {[...reference.months].reverse().map((row) => (
                        <button key={row.month} type="button" onClick={() => pick(row.amount)} aria-label={`${Number(row.month.slice(5))}월에 쓴 돈 ${formatWonApprox(row.amount)} 넣기`}>
                          <span>{Number(row.month.slice(5))}월</span>
                          <b>{formatWonApprox(row.amount)}</b>
                        </button>
                      ))}
                    </div>
                  )}
                  {refRows.map((row) => (
                    <button key={row.key} type="button" className="budget-reference-row" onClick={() => pick(row.amount)} aria-label={`${row.label} ${formatWonApprox(row.amount)} 넣기`}>
                      <span>{row.label}</span>
                      <b>{formatWonApprox(row.amount)}</b>
                    </button>
                  ))}
                </section>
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
          onConfirm={() => { setConfirmRemove(false); save(null); }}
        />
      )}
    </>
  );
};

export default BudgetSheet;
