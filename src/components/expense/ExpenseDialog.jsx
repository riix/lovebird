import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { categories, defaultCategoryId, getCategory } from '../../constants/categories.js';
import BottomSheet from '../common/BottomSheet.jsx';
import Icon from '../layout/Icon.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import { createKoreanMatcher } from '../../utils/hangul.js';
import { getExpenseDateRange, lastDayOf, localToday } from '../../utils/month.js';
import AnniversaryMark from '../anniversary/AnniversaryMark.jsx';
import { getNearbyOccurrences } from '../../utils/anniversary.js';
import { friendlyMessage } from '../../utils/errors.js';
import { formatAmountField, formatWon } from '../../utils/currency.js';
import { evaluateAmount, formatExpressionInput, isExpression } from '../../utils/amountExpression.js';

// 금액은 9자리(억 단위, 최대 999,999,999원)까지만 입력돼요.
const MAX_AMOUNT_DIGITS = 9;
const MAX_AMOUNT = 10 ** MAX_AMOUNT_DIGITS - 1;

// 금액 입력: 숫자는 세 자리마다 쉼표(12000 → 12,000), 사칙연산도 돼요(12,000+3,500). 저장할 땐 계산한 값을 써요.
const formatAmountInput = (value) => formatExpressionInput(value, MAX_AMOUNT_DIGITS);
const AMOUNT_OPERATORS = [['+', '더하기'], ['−', '빼기'], ['×', '곱하기'], ['÷', '나누기']];

// 저장할 수 없는 금액이면 이유를, 괜찮으면 빈 글자를 돌려줘요.
const getAmountError = (value) => {
  if (value === null) return '0으로 나눌 수 없어요.';
  if (value > MAX_AMOUNT) return `${formatWon(MAX_AMOUNT)}까지 입력할 수 있어요.`;
  if (value < 1) return '1원보다 작아서 기록할 수 없어요.';
  return '';
};

const formatDateLabel = (value) => `${Number(value.slice(5, 7))}월 ${Number(value.slice(8))}일`;

const MAX_MEMO_SUGGESTIONS = 10;

// 지출 기록·수정 창(DESIGN.md 3.7): 공용 아래 시트. 열릴 때마다 새로 그려서 입력값은 항상 처음부터예요.
// 저장이 끝나 open이 false가 되면 닫는 효과를 보여준 뒤 내려요.
const ExpenseDialog = ({ open, expense, defaultDate, defaultAmount = null, defaultMemo = null, history = [], anniversaries = [], showHolidays = true, currentUserId, onClose, onSave }) => {
  const [session, setSession] = useState(null);
  const closeRef = useRef(null);
  // 자동완성에서 지운 메모는 창을 다시 열어도 숨겨둬요(새로 고치기 전까지).
  const [dismissedMemos, setDismissedMemos] = useState([]);

  useEffect(() => {
    if (open) setSession({ key: Date.now(), expense, defaultDate, defaultAmount, defaultMemo });
    else closeRef.current?.();
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!session) return null;
  return (
    <ExpenseSheet
      key={session.key}
      expense={session.expense}
      defaultDate={session.defaultDate}
      defaultAmount={session.defaultAmount}
      defaultMemo={session.defaultMemo}
      history={history}
      anniversaries={anniversaries}
      showHolidays={showHolidays}
      currentUserId={currentUserId}
      dismissedMemos={dismissedMemos}
      setDismissedMemos={setDismissedMemos}
      closeRef={closeRef}
      onClose={() => { setSession(null); onClose(); }}
      onSave={onSave}
    />
  );
};

const ExpenseSheet = ({ expense, defaultDate, defaultAmount, defaultMemo, history, anniversaries, showHolidays, currentUserId, dismissedMemos, setDismissedMemos, closeRef, onClose, onSave }) => {
  // 처음 값: 이것과 달라졌으면(입력한 게 있으면) 바깥을 눌러도 닫히지 않아요.
  const [initial] = useState(() => ({
    amount: expense ? formatAmountField(expense.amount) : '',
    category: expense?.category || defaultCategoryId,
    memo: expense?.memo ?? '',
    date: expense?.date || defaultDate || localToday(),
    repeat: Boolean(expense?.recurring),
    anniversaryId: expense?.anniversaryId || null,
  }));
  // 미니앱에서 넘어온 금액·메모는 미리 채워 두되 '입력한 것'으로 쳐서, 바깥을 눌러도 바로 닫히지 않아요.
  const [amount, setAmount] = useState(() => initial.amount || formatAmountField(defaultAmount));
  const amountInputRef = useRef(null);
  // 계산을 마친 식. 금액을 다시 고치기 전까지 금액 아래에 보여줘요.
  const [calculated, setCalculated] = useState('');
  const amountValue = evaluateAmount(amount);
  const calculating = isExpression(amount);
  const calcError = calculating ? getAmountError(amountValue) : '';
  const [category, setCategory] = useState(initial.category);
  const [memo, setMemo] = useState(() => initial.memo || defaultMemo || '');
  const [date, setDate] = useState(initial.date);
  const [repeat, setRepeat] = useState(initial.repeat);
  const [anniversaryId, setAnniversaryId] = useState(initial.anniversaryId);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const dirty = amount !== initial.amount || category !== initial.category || memo !== initial.memo || date !== initial.date || repeat !== initial.repeat || anniversaryId !== initial.anniversaryId;

  // 카테고리를 직접 골랐으면(또는 수정 중이면) 그 카테고리에서 썼던 메모만 자동완성에 보여요. 고르기 전엔 전체.
  const [categoryPicked, setCategoryPicked] = useState(Boolean(expense));
  const memoHistory = useMemo(() => {
    const seen = new Set();
    return [...history]
      .filter((item) => item.userId === currentUserId)
      .filter((item) => !categoryPicked || item.category === category)
      .sort((a, b) => `${b.date} ${b.time || ''}`.localeCompare(`${a.date} ${a.time || ''}`))
      .flatMap((item) => {
        const value = (item.memo || '').trim();
        const key = value.toLocaleLowerCase('ko-KR');
        if (!value || seen.has(key)) return [];
        seen.add(key);
        return [{ value, category: item.category }];
      });
  }, [history, currentUserId, categoryPicked, category]);

  const suggestions = useMemo(() => {
    const matches = createKoreanMatcher(memo);
    return memoHistory
      .filter((item) => !dismissedMemos.includes(item.value.toLocaleLowerCase('ko-KR')))
      .filter((item) => matches(item.value))
      .slice(0, MAX_MEMO_SUGGESTIONS);
  }, [memo, memoHistory, dismissedMemos]);

  // 다음 달 '나갈 예정' 고정 지출 수정(planned): 반복 규칙만 고쳐요. 날짜는 그 달 안에서만(일 = 반복일).
  const planned = Boolean(expense?.planned);
  // 날짜는 두 달 전 달의 1일 ~ 이번 달 말일. 수정하는 기록이 범위 밖이면 그 날짜까지 넓혀요.
  const dateRange = useMemo(() => {
    if (expense?.planned) {
      const month = expense.date.slice(0, 7);
      return { min: `${month}-01`, max: lastDayOf(month) };
    }
    const range = getExpenseDateRange();
    const own = expense?.date;
    return {
      min: own && own < range.min ? own : range.min,
      max: own && own > range.max ? own : range.max,
    };
  }, [expense]);

  const submit = async (event) => {
    event.preventDefault();
    const value = amountValue;
    if (!amount) { setError('금액을 입력해 주세요.'); return; }
    const amountError = getAmountError(value);
    if (amountError) { setError(amountError); return; }
    if (!date) { setError('날짜를 골라 주세요.'); return; }
    if (date < dateRange.min || date > dateRange.max) {
      setError(`${formatDateLabel(dateRange.min)}부터 ${formatDateLabel(dateRange.max)}까지 고를 수 있어요.`);
      return;
    }
    const memoKey = memo.trim().toLocaleLowerCase('ko-KR');
    setDismissedMemos((current) => current.filter((item) => item !== memoKey));
    setSaving(true);
    setError('');
    try {
      await onSave({ amount: value, category, memo: memo.trim(), date, repeat, anniversaryId });
    } catch (err) {
      setError(friendlyMessage(err?.message) || '저장하지 못했어요.');
    } finally {
      setSaving(false);
    }
  };

  // 매달 반복 안내: 반복일은 기록한 날짜에서 가져와요. 지난 자동 기록을 고칠 땐 반복일이 그대로예요.
  const recurring = expense?.recurring;
  const followsThis = !recurring || recurring.isLatest;
  const repeatDay = followsThis && date ? Number(date.slice(8)) : recurring?.day;
  const amountChanged = recurring && amountValue !== expense.amount;
  const contentChanged = recurring && (category !== expense.category || memo.trim() !== (expense.memo || ''));
  let repeatHint = '';
  if (planned) {
    repeatHint = repeat ? '다음 기록부터 이 내용으로 자동 기록돼요' : '반복을 꺼요. 이미 기록된 지출은 남아요';
  } else if (repeat && repeatDay) {
    repeatHint = `매달 ${repeatDay}일에 같은 내용으로 자동 기록돼요${repeatDay >= 29 ? ' (없는 달은 말일)' : ''}`;
    if (recurring?.isLatest && amountChanged) repeatHint = '바꾼 금액은 다음 달에도 적용돼요';
    else if (recurring?.isLatest && contentChanged) repeatHint = '바꾼 내용은 다음 달에도 적용돼요';
  } else if (!repeat && recurring) {
    repeatHint = '다음 달부터 자동 기록하지 않아요. 이미 기록된 지출은 남아요';
  }

  const clearAmount = () => {
    setAmount('');
    setCalculated('');
    amountInputRef.current?.focus();
  };

  // 쉼표가 늘거나 줄어도 커서가 같은 글자 뒤에 머물게 해요.
  const updateAmount = (value, caretAt) => {
    const beforeCaret = formatAmountInput(value.slice(0, caretAt)).replaceAll(',', '').length;
    const next = formatAmountInput(value);
    setAmount(next);
    setCalculated('');
    window.requestAnimationFrame(() => {
      let caret = 0;
      for (let seen = 0; caret < next.length && seen < beforeCaret; caret += 1) if (next[caret] !== ',') seen += 1;
      try { amountInputRef.current?.setSelectionRange(caret, caret); } catch { /* 포커스가 없으면 무시 */ }
    });
  };

  const handleAmountChange = ({ target }) => updateAmount(target.value, target.selectionStart ?? target.value.length);

  // 휴대폰 숫자 키패드에는 연산자가 없어서 버튼으로 넣어요. 금액 칸을 벗어나 있었으면 맨 끝에 붙여요.
  const insertOperator = (operator) => {
    const input = amountInputRef.current;
    const focused = document.activeElement === input;
    const start = focused ? input.selectionStart : amount.length;
    const end = focused ? input.selectionEnd : amount.length;
    input.focus();
    updateAmount(amount.slice(0, start) + operator + amount.slice(end), start + 1);
  };

  // 칸을 벗어나거나 Enter·=를 누르면 식을 계산한 금액으로 바꿔요. 계산할 수 없으면 고칠 수 있게 그대로 둬요.
  const commitAmount = () => {
    if (!calculating || calcError) return;
    setAmount(formatAmountField(amountValue));
    setCalculated(/[+−×÷.]$/.test(amount) ? '' : amount);
  };

  const handleAmountKeyDown = (event) => {
    if (event.key !== '=' && !(event.key === 'Enter' && calculating)) return;
    event.preventDefault();
    commitAmount();
  };

  const selectSuggestion = (suggestion) => {
    setMemo(suggestion.value);
    if (suggestion.category) setCategory(suggestion.category);
    setSuggestionsOpen(false);
    setActiveSuggestion(-1);
  };

  const dismissSuggestion = (suggestion) => {
    const key = suggestion.value.toLocaleLowerCase('ko-KR');
    setDismissedMemos((current) => current.includes(key) ? current : [...current, key]);
    setActiveSuggestion(-1);
    setSuggestionsOpen(true);
  };

  const handleMemoKeyDown = (event) => {
    if (!suggestionsOpen || !suggestions.length) {
      if (event.key === 'ArrowDown') setSuggestionsOpen(true);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveSuggestion((current) => (current + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveSuggestion((current) => current <= 0 ? suggestions.length - 1 : current - 1);
    } else if (event.key === 'Enter' && activeSuggestion >= 0) {
      event.preventDefault();
      selectSuggestion(suggestions[activeSuggestion]);
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    }
  };

  // 가족 기념일(DESIGN.md 3.18): 고른 날짜가 기념일 7일 전~당일이면 칩으로 제안해요.
  // 누르면 연결(작년 지출 비교용)하고, 메모가 비었으면 이름을, 카테고리를 안 바꿨으면 '기부·후원·경조사'를 채워요.
  // 매년 챙기는 날(설날·어버이날 등)은 연결 없이 메모·카테고리만 채워요. 이미 연결한 기념일은 날짜가 멀어도 보여요.
  const nearby = useMemo(() => {
    if (planned || !date) return [];
    const list = getNearbyOccurrences(anniversaries, date, { holidays: showHolidays });
    const linked = anniversaryId && anniversaries.find((item) => item.id === anniversaryId);
    if (linked && !list.some((item) => item.id === linked.id)) list.unshift({ key: `linked-${linked.id}`, id: linked.id, name: linked.name, kind: linked.kind, holiday: false });
    const seen = new Set();
    return list.filter((item) => (seen.has(item.id) ? false : seen.add(item.id)));
  }, [anniversaries, date, showHolidays, anniversaryId, planned]);
  const pickAnniversary = (occurrence) => {
    if (!occurrence.holiday && anniversaryId === occurrence.id) { setAnniversaryId(null); return; }
    if (!occurrence.holiday) setAnniversaryId(occurrence.id);
    if (!memo.trim()) setMemo(occurrence.name);
    if (category === initial.category && !expense) setCategory('giving');
  };

  const title = planned ? '예정 수정' : expense ? '지출 수정' : '지출 기록';

  return <BottomSheet className="expense-sheet" labelledBy="expense-sheet-title" dismissible={!dirty} closeRef={closeRef} onClose={onClose}>
    {(close) => <>
      <div className="sheet-heading">
        <h2 id="expense-sheet-title">{title}</h2>
        <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
      </div>
      <form className="expense-form" onSubmit={submit}>
        <div className="month-sheet-body">
          <div className="amount-head">
            <label className="field-label" htmlFor="expense-amount">{planned ? '얼마가 나가나요?' : '얼마를 썼나요?'}</label>
            <div className="amount-operators" role="group" aria-label="금액 계산">
              {AMOUNT_OPERATORS.map(([operator, label]) => (
                // 누르는 동안 포커스를 뺏지 않아 숫자 키패드가 그대로 남아요.
                <button key={operator} type="button" aria-label={label} onPointerDown={(event) => event.preventDefault()} onMouseDown={(event) => event.preventDefault()} onClick={() => insertOperator(operator)}>{operator}</button>
              ))}
            </div>
          </div>
          <div className={`amount-input-wrap${amount.length > 14 ? ' is-long' : ''}`}><input ref={amountInputRef} id="expense-amount" autoFocus inputMode="numeric" autoComplete="off" placeholder="0" value={amount} aria-describedby="expense-amount-calc" onChange={handleAmountChange} onKeyDown={handleAmountKeyDown} onBlur={commitAmount} />{amount && (
            // 누르는 동안 포커스를 뺏지 않아 모바일 숫자 키패드가 그대로 남아요.
            <button type="button" className="amount-clear" aria-label="금액 지우기" onPointerDown={(event) => event.preventDefault()} onClick={clearAmount}><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18"><circle cx="9" cy="9" r="9" fill="currentColor" /><path d="M6.2 6.2l5.6 5.6M11.8 6.2l-5.6 5.6" stroke="var(--color-on-strong)" strokeWidth="1.6" strokeLinecap="round" /></svg></button>
          )}<span>원</span></div>
          <p className={`amount-calc${calcError ? ' is-error' : ''}`} id="expense-amount-calc" aria-live="polite"><span>{calculating ? calcError || `= ${formatWon(amountValue)}` : calculated}</span></p>
          <>
            <div className="field-label" id="expense-category-label">카테고리</div>
            <div className="category-picker" role="group" aria-labelledby="expense-category-label">
              {categories.map((item) => (
                <button
                  className={`category-choice${category === item.id ? ' is-selected' : ''}`}
                  key={item.id}
                  type="button"
                  aria-pressed={category === item.id}
                  onClick={() => { setCategory(item.id); setCategoryPicked(true); }}
                  style={{ '--category-color': item.color }}
                >
                  <span className="category-choice-icon"><CategoryIcon name={item.icon} /></span>
                  <span>{item.label.split('·').map((part, index) => <Fragment key={part}>{index > 0 && <>·<wbr /></>}{part}</Fragment>)}</span>
                </button>
              ))}
            </div>
            <label className="field-label" htmlFor="expense-memo">메모 <span>선택</span></label>
            <div className="memo-autocomplete" data-sheet-reveal>
              <input
                className="text-input"
                id="expense-memo"
                maxLength={200}
                placeholder="어디에 썼나요?"
                value={memo}
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen && suggestions.length > 0}
                aria-controls="expense-memo-options"
                aria-activedescendant={activeSuggestion >= 0 ? `memo-option-${activeSuggestion}` : undefined}
                onFocus={() => setSuggestionsOpen(true)}
                onBlur={() => { setSuggestionsOpen(false); setActiveSuggestion(-1); }}
                onKeyDown={handleMemoKeyDown}
                onChange={(event) => { setMemo(event.target.value); setSuggestionsOpen(true); setActiveSuggestion(-1); }}
              />
              {suggestionsOpen && suggestions.length > 0 && (
                <div className="memo-suggestions" id="expense-memo-options" role="listbox" aria-label="이전 메모">
                  {suggestions.map((suggestion, index) => (
                    <div className="memo-suggestion-row" key={suggestion.value} role="presentation">
                      <button
                        className={`memo-suggestion${activeSuggestion === index ? ' is-active' : ''}`}
                        id={`memo-option-${index}`}
                        type="button"
                        role="option"
                        aria-selected={activeSuggestion === index}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => selectSuggestion(suggestion)}
                      >
                        <span>{suggestion.value}</span><small>{getCategory(suggestion.category).label}</small>
                      </button>
                      <button
                        className="memo-suggestion-delete"
                        type="button"
                        aria-label={`${suggestion.value} 자동완성 항목 삭제`}
                        title="자동완성 목록에서 삭제"
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => dismissSuggestion(suggestion)}
                      >×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <label className="field-label" htmlFor="expense-date">{planned ? '날짜 (매달 이 날)' : '날짜'}</label><input className="text-input" id="expense-date" type="date" min={dateRange.min} max={dateRange.max} value={date} onChange={(event) => setDate(event.target.value)} />
            {nearby.length > 0 && (
              <>
                <div className="field-label" id="expense-anniversary-label">기념일 <span>선택</span></div>
                <div className="anniversary-picks" role="group" aria-labelledby="expense-anniversary-label">
                  {nearby.map((occurrence) => {
                    const selected = !occurrence.holiday && anniversaryId === occurrence.id;
                    return (
                      <button key={occurrence.key} type="button" className={`anniversary-pick${selected ? ' is-selected' : ''}`} aria-pressed={occurrence.holiday ? undefined : selected} onClick={() => pickAnniversary(occurrence)}>
                        <AnniversaryMark kind={occurrence.kind} size={22} />
                        {occurrence.name}{occurrence.date && <small>{Number(occurrence.date.slice(5, 7))}/{Number(occurrence.date.slice(8))}</small>}
                        {selected && <Icon name="check" size={14} strokeWidth={2.4} />}
                      </button>
                    );
                  })}
                </div>
                <p className="repeat-hint anniversary-pick-hint">{anniversaryId ? '연결하면 내년 이맘때 얼마 썼는지 알려드려요' : '누르면 메모와 카테고리를 채우고 기념일에 연결해요'}</p>
              </>
            )}
            <div className="repeat-field">
              <label className="repeat-toggle" htmlFor="expense-repeat">
                <span>매달 반복</span>
                <input id="expense-repeat" type="checkbox" role="switch" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} aria-describedby={repeatHint ? 'expense-repeat-hint' : undefined} />
                <i aria-hidden="true" />
              </label>
              {repeatHint && <p className="repeat-hint" id="expense-repeat-hint">{repeatHint}</p>}
            </div>
          </>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="expense-sheet-actions"><button className="button-primary" type="submit" disabled={saving}>{saving ? '저장 중…' : expense ? '고친 내용 저장' : '기록하기'}</button></div>
        </div>
      </form>
    </>}
  </BottomSheet>;
};

export default ExpenseDialog;
