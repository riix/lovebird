import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { categories, defaultCategoryId, getCategory } from '../../constants/categories.js';
import AmountField from '../common/AmountField.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import Icon from '../layout/Icon.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import { createKoreanMatcher } from '../../utils/hangul.js';
import { getExpenseDateRange, lastDayOf, localToday } from '../../utils/month.js';
import AnniversaryMark from '../anniversary/AnniversaryMark.jsx';
import { getNearbyOccurrences } from '../../utils/anniversary.js';
import { friendlyMessage } from '../../utils/errors.js';
import { tip } from '../../utils/tooltip.js';
import { formatAmountField } from '../../utils/currency.js';
import { evaluateAmount, getAmountError } from '../../utils/amountExpression.js';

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
    highlighted: Boolean(expense?.highlighted),
  }));
  // 미니앱에서 넘어온 금액·메모는 미리 채워 두되 '입력한 것'으로 쳐서, 바깥을 눌러도 바로 닫히지 않아요.
  const [amount, setAmount] = useState(() => initial.amount || formatAmountField(defaultAmount));
  const amountValue = evaluateAmount(amount);
  const [category, setCategory] = useState(initial.category);
  const [memo, setMemo] = useState(() => initial.memo || defaultMemo || '');
  const [date, setDate] = useState(initial.date);
  const [repeat, setRepeat] = useState(initial.repeat);
  const [highlighted, setHighlighted] = useState(initial.highlighted);
  const [anniversaryId, setAnniversaryId] = useState(initial.anniversaryId);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const dirty = amount !== initial.amount || category !== initial.category || memo !== initial.memo || date !== initial.date || repeat !== initial.repeat || anniversaryId !== initial.anniversaryId || highlighted !== initial.highlighted;

  // 카테고리를 직접 골랐는지(수정 중이면 고른 것으로 쳐요). 처음부터 골라져 있는 식비는 직접 고른 게 아니라서 기념일 버튼이 바꿀 수 있어요.
  const [categoryPicked, setCategoryPicked] = useState(Boolean(expense));
  // 기념일 버튼이 채운 값: memo는 채운 이름, category는 채우기 전 카테고리. 직접 고치면 비워서, 직접 적은 값은 버튼이 건드리지 않아요.
  const [filled, setFilled] = useState({ memo: null, category: null });
  const changeMemo = (value) => { setMemo(value); setFilled((current) => ({ ...current, memo: null })); };
  const pickCategory = (id) => { setCategory(id); setCategoryPicked(true); setFilled((current) => ({ ...current, category: null })); };

  // 메모 자동완성은 골라진 카테고리에서 썼던 메모만 보여요(새 기록은 처음부터 식비).
  const memoHistory = useMemo(() => {
    const seen = new Set();
    return [...history]
      .filter((item) => item.userId === currentUserId)
      .filter((item) => item.category === category)
      .sort((a, b) => `${b.date} ${b.time || ''}`.localeCompare(`${a.date} ${a.time || ''}`))
      .flatMap((item) => {
        const value = (item.memo || '').trim();
        const key = value.toLocaleLowerCase('ko-KR');
        if (!value || seen.has(key)) return [];
        seen.add(key);
        return [{ value, category: item.category }];
      });
  }, [history, currentUserId, category]);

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
      await onSave({ amount: value, category, memo: memo.trim(), date, repeat, anniversaryId, highlighted });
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

  const selectSuggestion = (suggestion) => {
    changeMemo(suggestion.value);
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
  // 누르면 연결(작년 지출 비교용)하고, 메모가 비었으면 이름을, 카테고리를 직접 안 골랐으면 '기부·후원·경조사'를 채워요.
  // 다른 기념일로 바꿔 누르면 채운 이름도 바뀌고, 다시 눌러 연결을 풀면 채운 값도 되돌려요.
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
    if (!occurrence.holiday && anniversaryId === occurrence.id) {
      setAnniversaryId(null);
      if (filled.memo) setMemo('');
      if (filled.category) setCategory(filled.category);
      setFilled({ memo: null, category: null });
      return;
    }
    if (!occurrence.holiday) setAnniversaryId(occurrence.id);
    const next = { ...filled };
    // 이미 연결한 기념일이 있으면, 연결하지 않는 매년 챙기는 날은 그 기념일 이름을 덮지 않아요.
    if (!memo.trim() || (filled.memo && !(occurrence.holiday && anniversaryId))) {
      setMemo(occurrence.name);
      next.memo = occurrence.name;
    }
    if (!categoryPicked && !filled.category) {
      setCategory('giving');
      next.category = category;
    }
    setFilled(next);
  };
  const pickHint = nearby.every((item) => item.holiday) ? '누르면 메모와 카테고리를 채워요' : '누르면 메모와 카테고리를 채우고 기념일에 연결해요';

  const title = planned ? '예정 수정' : expense ? '지출 수정' : '지출 기록';

  return <BottomSheet className="expense-sheet" labelledBy="expense-sheet-title" dismissible={!dirty} closeRef={closeRef} onClose={onClose}>
    {(close) => <>
      <div className="sheet-heading">
        <h2 id="expense-sheet-title">{title}</h2>
        <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
      </div>
      <form className="expense-form" onSubmit={submit}>
        <div className="month-sheet-body">
          <AmountField id="expense-amount" label={planned ? '얼마가 나가나요?' : '얼마를 썼나요?'} value={amount} onChange={setAmount} autoFocus />
          <>
            <div className="field-label" id="expense-category-label">카테고리</div>
            <div className="category-picker" role="group" aria-labelledby="expense-category-label">
              {categories.map((item) => (
                <button
                  className={`category-choice${category === item.id ? ' is-selected' : ''}`}
                  key={item.id}
                  type="button"
                  aria-pressed={category === item.id}
                  onClick={() => pickCategory(item.id)}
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
                onChange={(event) => { changeMemo(event.target.value); setSuggestionsOpen(true); setActiveSuggestion(-1); }}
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
                        {...tip('자동완성 목록에서 삭제')}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => dismissSuggestion(suggestion)}
                      >×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* 형광펜은 기록 한 건에만 칠해요. 반복 규칙만 고치는 '예정 수정'에는 없어요. */}
            {!planned && (
              <div className="repeat-field">
                <label className="repeat-toggle" htmlFor="expense-highlight">
                  <span>{highlighted ? <mark>형광펜</mark> : '형광펜'}</span>
                  <input id="expense-highlight" type="checkbox" role="switch" checked={highlighted} onChange={(event) => setHighlighted(event.target.checked)} aria-describedby={highlighted ? 'expense-highlight-hint' : undefined} />
                  <i aria-hidden="true" />
                </label>
                {highlighted && <p className="repeat-hint" id="expense-highlight-hint">{repeat ? '달력과 목록에서 이번 기록에만 칠해요' : '달력과 목록에 칠해서 눈에 띄게 해요'}</p>}
              </div>
            )}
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
                <p className="repeat-hint anniversary-pick-hint">{anniversaryId ? '연결하면 내년 이맘때 얼마 썼는지 알려드려요' : pickHint}</p>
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
