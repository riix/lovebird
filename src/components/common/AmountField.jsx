import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { formatAmountField, formatWon } from '../../utils/currency.js';
import { evaluateAmount, formatExpressionInput, getAmountError, isExpression, MAX_AMOUNT_DIGITS } from '../../utils/amountExpression.js';
import { prefersReducedMotion } from '../../utils/motion.js';

// 금액 적는 칸(DESIGN.md 3.7): 지출 기록·지출 예산·기념일·회비 계산기가 함께 써요.
// value는 화면에 보이는 글자(12,000 또는 식 12,000+3,500)예요. 쓰는 쪽에서 evaluateAmount(value)로 계산한 값을, getAmountError로 저장할 수 없는 이유를 구해요.
const formatAmountInput = (value) => formatExpressionInput(value, MAX_AMOUNT_DIGITS);
// 나누기 버튼은 없어요(12/24 사용자). 키보드로 / 를 치면 나눗셈도 계산해요.
const AMOUNT_OPERATORS = [['+', '더하기'], ['−', '빼기'], ['×', '곱하기']];
const REVEAL_MS = 500; // 경고할 때 칸까지 부드럽게 스크롤하는 동안
// 누르는 동안 포커스를 뺏지 않아 휴대폰 숫자 키패드가 그대로 남아요.
const keepFocus = { onPointerDown: (event) => event.preventDefault(), onMouseDown: (event) => event.preventDefault() };

// hint: 금액 아래 안내 한 줄. 계산 줄이 보일 땐 그 자리를 계산 줄이 써요.
// inputLabel: 화면의 라벨만으로 어느 칸인지 알 수 없을 때(회비 계산기) 읽어 줄 이름.
// operatorsBeside: 연산자를 라벨 줄 대신 입력 칸 왼쪽에(지출 기록 창·기념일). 그때는 라벨 줄 오른쪽에 headAction 버튼을 둘 수 있어요.
// ref.warn(message): 저장할 수 없을 때 쓰는 쪽에서 불러요. 금액 아래 빨간 글씨와 빨간 선으로 알리고 이 칸으로 옮겨요. 금액을 고치면 사라져요.
const AmountField = forwardRef(({ id, label, inputLabel, value, onChange, autoFocus = false, className = '', hint, operatorsBeside = false, headAction }, ref) => {
  const inputRef = useRef(null);
  // 계산을 마친 식. 금액이 그 결과 그대로인 동안 금액 아래에 보여줘요.
  const [calculated, setCalculated] = useState(null); // { expression, result }
  const calculating = isExpression(value);
  const amount = evaluateAmount(value);
  const error = calculating ? getAmountError(amount) : '';
  // 경고는 그때의 금액에만 붙어 있어요(붙여넣기처럼 밖에서 금액이 바뀌어도 사라져요).
  const [warning, setWarning] = useState(null); // { message, value }
  const warned = warning?.value === value ? warning.message : '';
  const calcText = warned || (calculating ? error || `= ${formatWon(amount)}` : calculated?.result === value ? calculated.expression : '');

  useImperativeHandle(ref, () => ({
    warn: (message) => {
      const input = inputRef.current;
      // 문구를 먼저 그려야 칸으로 옮길 때 함께 읽어 줘요. 아이폰은 누른 바로 그때 포커스해야 키보드가 올라와서 기다리지 않아요.
      flushSync(() => setWarning({ message, value }));
      const field = input.closest('.amount-field');
      const body = field.closest('.month-sheet-body');
      const behavior = prefersReducedMotion() ? 'auto' : 'smooth';
      field.dataset.revealing = ''; // 시트가 포커스된 칸으로 바로 건너뛰지 않게(BottomSheet)
      window.setTimeout(() => { delete field.dataset.revealing; }, REVEAL_MS);
      input.focus({ preventScroll: true });
      if (body) {
        const box = body.getBoundingClientRect();
        const rect = field.getBoundingClientRect();
        body.scrollTo({ top: body.scrollTop + rect.top - box.top - (box.height - rect.height) / 2, behavior });
      } else field.scrollIntoView({ block: 'center', behavior });
    },
  }), [value]);

  // 쉼표가 늘거나 줄어도 커서가 같은 글자 뒤에 머물게 해요.
  const update = (text, caretAt) => {
    const beforeCaret = formatAmountInput(text.slice(0, caretAt)).replaceAll(',', '').length;
    const next = formatAmountInput(text);
    onChange(next);
    setCalculated(null);
    setWarning(null);
    window.requestAnimationFrame(() => {
      let caret = 0;
      for (let seen = 0; caret < next.length && seen < beforeCaret; caret += 1) if (next[caret] !== ',') seen += 1;
      try { inputRef.current?.setSelectionRange(caret, caret); } catch { /* 포커스가 없으면 무시 */ }
    });
  };
  const handleChange = ({ target }) => update(target.value, target.selectionStart ?? target.value.length);

  // 휴대폰 숫자 키패드에는 연산자가 없어서 버튼으로 넣어요. 금액 칸을 벗어나 있었으면 맨 끝에 붙여요.
  const insertOperator = (operator) => {
    const input = inputRef.current;
    const focused = document.activeElement === input;
    const start = focused ? input.selectionStart : value.length;
    const end = focused ? input.selectionEnd : value.length;
    input.focus();
    update(value.slice(0, start) + operator + value.slice(end), start + 1);
  };

  // 칸을 벗어나거나 Enter·=를 누르면 식을 계산한 금액으로 바꿔요. 계산할 수 없으면 고칠 수 있게 그대로 둬요.
  const commit = () => {
    if (!calculating) return;
    if (error) { setWarning({ message: error, value }); return; }
    const result = formatAmountField(amount);
    setCalculated(/[+−×÷.]$/.test(value) ? null : { expression: value, result });
    onChange(result);
  };
  const handleKeyDown = (event) => {
    if (event.key !== '=' && !(event.key === 'Enter' && calculating)) return;
    event.preventDefault();
    commit();
  };
  const clear = () => {
    onChange('');
    setCalculated(null);
    setWarning(null);
    inputRef.current?.focus();
  };

  const operators = (
    <div className="amount-operators" role="group" aria-label="금액 계산">
      {AMOUNT_OPERATORS.map(([operator, name]) => (
        <button key={operator} type="button" aria-label={name} {...keepFocus} onClick={() => insertOperator(operator)}>{operator}</button>
      ))}
    </div>
  );

  return (
    <div className={`amount-field${operatorsBeside ? ' is-beside' : ''}${warned ? ' is-invalid' : ''} ${className}`.trim()}>
      <div className="amount-head">
        <label className="field-label" htmlFor={id}>{label}</label>
        {operatorsBeside ? headAction : operators}
      </div>
      <div className={`amount-input-wrap${value.length > (operatorsBeside ? 9 : 14) ? ' is-long' : ''}${operatorsBeside && value.length > 11 ? ' is-longer' : ''}`}>
        {operatorsBeside && operators}
        <input ref={inputRef} id={id} autoFocus={autoFocus} inputMode="numeric" autoComplete="off" placeholder="0" value={value} aria-label={inputLabel} aria-invalid={Boolean(warned)} aria-describedby={`${id}-calc`} onChange={handleChange} onKeyDown={handleKeyDown} onBlur={commit} />
        {value && (
          <button type="button" className="amount-clear" aria-label="금액 지우기" {...keepFocus} onClick={clear}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="9" fill="currentColor" /><path d="M6.2 6.2l5.6 5.6M11.8 6.2l-5.6 5.6" stroke="var(--color-on-strong)" strokeWidth="1.6" strokeLinecap="round" /></svg></button>
        )}
        <span>원</span>
      </div>
      <p className={`amount-calc${warned || error ? ' is-error' : ''}`} id={`${id}-calc`} aria-live="polite"><span>{calcText}</span></p>
      {hint && <p className={`repeat-hint amount-hint${calcText ? ' is-covered' : ''}`}>{hint}</p>}
    </div>
  );
});
AmountField.displayName = 'AmountField';

export default AmountField;
