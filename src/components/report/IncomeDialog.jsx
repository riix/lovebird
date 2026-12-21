import { useMemo, useRef, useState } from 'react';
import BottomSheet from '../common/BottomSheet.jsx';
import SortTabs from '../common/SortTabs.jsx';
import Icon from '../layout/Icon.jsx';
import AmountField, { MAX_AMOUNT, parseAmount } from './AmountField.jsx';
import { INCOME_KINDS } from '../../services/income.js';
import { formatAmountField } from '../../utils/currency.js';
import { getExpenseDateRange } from '../../utils/month.js';
import { friendlyMessage } from '../../utils/errors.js';

const formatDateLabel = (value) => `${Number(value.slice(5, 7))}월 ${Number(value.slice(8))}일`;

// 수입 기록·수정 창(DESIGN.md 3.25): 주수입/추가수입 → 금액 → 어떤 돈인지(선택) → 날짜.
// 날짜는 지출과 같은 범위(두 달 전 1일 ~ 이번 달 말일). 고칠 땐 원래 날짜가 범위 밖이어도 그대로 둘 수 있어요.
const IncomeDialog = ({ income, defaultKind = 'main', defaultDate, onClose, onSave }) => {
  const initial = useMemo(() => ({
    kind: income?.kind || defaultKind,
    amount: income ? formatAmountField(income.amount) : '',
    memo: income?.memo || '',
    date: income?.date || defaultDate,
    repeat: Boolean(income?.recurring),
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [kind, setKind] = useState(initial.kind);
  const [amount, setAmount] = useState(initial.amount);
  const [memo, setMemo] = useState(initial.memo);
  const [date, setDate] = useState(initial.date);
  const [repeat, setRepeat] = useState(initial.repeat);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const amountRef = useRef(null);
  const closeRef = useRef(null);
  const dirty = kind !== initial.kind || amount !== initial.amount || memo !== initial.memo || date !== initial.date || repeat !== initial.repeat;

  const dateRange = useMemo(() => {
    const range = getExpenseDateRange();
    const own = income?.date;
    return { min: own && own < range.min ? own : range.min, max: own && own > range.max ? own : range.max };
  }, [income]);

  const submit = async (event) => {
    event.preventDefault();
    const value = parseAmount(amount);
    if (!Number.isSafeInteger(value) || value < 1) { setError('금액을 입력해 주세요.'); return; }
    if (value > MAX_AMOUNT) { setError(`${formatAmountField(MAX_AMOUNT)}원까지 입력할 수 있어요.`); return; }
    if (!date) { setError('날짜를 골라 주세요.'); return; }
    if (date < dateRange.min || date > dateRange.max) { setError(`${formatDateLabel(dateRange.min)}부터 ${formatDateLabel(dateRange.max)}까지 고를 수 있어요.`); return; }
    setSaving(true);
    setError('');
    try {
      await onSave({ kind, amount: value, memo: memo.trim(), date, repeat: kind === 'main' && repeat });
      closeRef.current?.();
    } catch (err) {
      setError(friendlyMessage(err?.message) || '저장하지 못했어요.');
      setSaving(false);
    }
  };

  // 고정 수입 안내(주수입만): 반복일은 기록한 날짜에서 가져와요. 지난 기록을 고칠 땐 반복일이 그대로예요.
  const recurring = income?.recurring;
  const repeatDay = (!recurring || recurring.isLatest) && date ? Number(date.slice(8)) : recurring?.day;
  let repeatHint = '';
  if (repeat && repeatDay) repeatHint = `매달 ${repeatDay}일에 같은 금액으로 자동 기록돼요${repeatDay >= 29 ? ' (없는 달은 말일)' : ''}`;
  else if (!repeat && recurring) repeatHint = '다음 달부터 자동 기록하지 않아요. 이미 기록된 수입은 남아요';

  return (
    <BottomSheet className="expense-sheet income-sheet" labelledBy="income-sheet-title" dismissible={!dirty} closeRef={closeRef} onClose={onClose}>
      {(close) => <>
        <div className="sheet-heading">
          <h2 id="income-sheet-title">{income ? '수입 수정' : '수입 기록'}</h2>
          <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
        </div>
        <form className="expense-form" onSubmit={submit}>
          <div className="month-sheet-body">
            <div className="income-kind"><SortTabs options={INCOME_KINDS} value={kind} onChange={setKind} label="수입 종류" /></div>
            <AmountField ref={amountRef} id="income-amount" label="얼마가 들어왔나요?" value={amount} onChange={setAmount} autoFocus />
            <label className="field-label" htmlFor="income-memo">어떤 돈인가요? <span>선택</span></label>
            <input className="text-input" id="income-memo" maxLength={200} autoComplete="off" placeholder={kind === 'main' ? '예: 월급' : '예: 상여금, 중고 판매'} value={memo} onChange={(event) => setMemo(event.target.value)} />
            <label className="field-label" htmlFor="income-date">날짜</label>
            <input className="text-input" id="income-date" type="date" min={dateRange.min} max={dateRange.max} value={date} onChange={(event) => setDate(event.target.value)} />
            {kind === 'main' && (
              <div className="repeat-field">
                <label className="repeat-toggle" htmlFor="income-repeat">
                  <span>고정 수입 (매달 반복)</span>
                  <input id="income-repeat" type="checkbox" role="switch" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} aria-describedby={repeatHint ? 'income-repeat-hint' : undefined} />
                  <i aria-hidden="true" />
                </label>
                {repeatHint && <p className="repeat-hint" id="income-repeat-hint">{repeatHint}</p>}
              </div>
            )}
            {error && <p className="form-error" role="alert">{error}</p>}
            <div className="expense-sheet-actions"><button className="button-primary" type="submit" disabled={saving}>{saving ? '저장 중…' : income ? '고친 내용 저장' : '기록하기'}</button></div>
          </div>
        </form>
      </>}
    </BottomSheet>
  );
};

export default IncomeDialog;
