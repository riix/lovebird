import { forwardRef } from 'react';
import { formatAmountField } from '../../utils/currency.js';

// 금액 칸(지출 기록 창과 같은 모양·동작): 세 자리 쉼표 자동, 쉼표가 늘거나 줄어도 커서는 같은 숫자 뒤, 9자리까지.
export const MAX_AMOUNT_DIGITS = 9;
export const MAX_AMOUNT = 10 ** MAX_AMOUNT_DIGITS - 1;
export const parseAmount = (value) => Number(String(value).replaceAll(',', ''));
const formatAmountInput = (value) => formatAmountField(String(value).replace(/\D/g, '').replace(/^0+/, '').slice(0, MAX_AMOUNT_DIGITS));

const AmountField = forwardRef(({ id, label, value, onChange, autoFocus = false }, ref) => {
  const handleChange = (event) => {
    const input = event.target;
    const digitsBeforeCaret = input.value.slice(0, input.selectionStart ?? input.value.length).replace(/\D/g, '').replace(/^0+/, '').length;
    const next = formatAmountInput(input.value);
    onChange(next);
    window.requestAnimationFrame(() => {
      let caret = 0;
      for (let seen = 0; caret < next.length && seen < digitsBeforeCaret; caret += 1) if (/\d/.test(next[caret])) seen += 1;
      try { input.setSelectionRange(caret, caret); } catch { /* 포커스가 없으면 무시 */ }
    });
  };
  const clear = () => {
    onChange('');
    ref?.current?.focus();
  };
  return (
    <>
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="amount-input-wrap">
        <input ref={ref} id={id} autoFocus={autoFocus} inputMode="numeric" autoComplete="off" placeholder="0" value={value} onChange={handleChange} />
        {value && (
          // 누르는 동안 포커스를 뺏지 않아 모바일 숫자 키패드가 그대로 남아요.
          <button type="button" className="amount-clear" aria-label="금액 지우기" onPointerDown={(event) => event.preventDefault()} onClick={clear}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="9" fill="currentColor" /><path d="M6.2 6.2l5.6 5.6M11.8 6.2l-5.6 5.6" stroke="var(--color-on-strong)" strokeWidth="1.6" strokeLinecap="round" /></svg></button>
        )}
        <span>원</span>
      </div>
    </>
  );
});
AmountField.displayName = 'AmountField';

export default AmountField;
