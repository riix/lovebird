import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { categories, defaultCategoryId, getCategory } from '../../constants/categories.js';
import AmountField from '../common/AmountField.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import Icon from '../layout/Icon.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import PasteExpenses from './PasteExpenses.jsx';
import SubcategoryFields from './SubcategoryFields.jsx';
import { getDefaultSubcategory, getSubcategories, hasSubcategories, isGift } from '../../constants/subcategories.js';
import { createKoreanMatcher } from '../../utils/hangul.js';
import { getExpenseDateRange, lastDayOf, localToday } from '../../utils/month.js';
import { friendlyMessage } from '../../utils/errors.js';
import { tip } from '../../utils/tooltip.js';
import { formatAmountField, formatWon } from '../../utils/currency.js';
import { getPasteReason, markRecorded, parsePastedExpenses } from '../../utils/pasteExpense.js';
import { evaluateAmount, getAmountError } from '../../utils/amountExpression.js';

const formatDateLabel = (value) => `${Number(value.slice(5, 7))}월 ${Number(value.slice(8))}일`;

const MAX_MEMO_SUGGESTIONS = 10;

// 지출 기록·수정 창(DESIGN.md 3.7): 공용 아래 시트. 열릴 때마다 새로 그려서 입력값은 항상 처음부터예요.
// 저장이 끝나 open이 false가 되면 닫는 효과를 보여준 뒤 내려요.
const ExpenseDialog = ({ open, expense, defaultDate, defaultAmount = null, defaultMemo = null, defaultCategory = null, history = [], currentUserId, onClose, onSave, onSaveMany }) => {
  const [session, setSession] = useState(null);
  const closeRef = useRef(null);
  // 자동완성에서 지운 메모는 창을 다시 열어도 숨겨둬요(새로 고치기 전까지).
  const [dismissedMemos, setDismissedMemos] = useState([]);

  useEffect(() => {
    if (open) setSession({ key: Date.now(), expense, defaultDate, defaultAmount, defaultMemo, defaultCategory });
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
      defaultCategory={session.defaultCategory}
      history={history}
      currentUserId={currentUserId}
      dismissedMemos={dismissedMemos}
      setDismissedMemos={setDismissedMemos}
      closeRef={closeRef}
      onClose={() => { setSession(null); onClose(); }}
      onSave={onSave}
      onSaveMany={onSaveMany}
    />
  );
};

const ExpenseSheet = ({ expense, defaultDate, defaultAmount, defaultMemo, defaultCategory, history, currentUserId, dismissedMemos, setDismissedMemos, closeRef, onClose, onSave, onSaveMany }) => {
  // 처음 값: 이것과 달라졌으면(입력한 게 있으면) 바깥을 눌러도 닫히지 않아요.
  const [initial] = useState(() => ({
    amount: expense ? formatAmountField(expense.amount) : '',
    category: expense?.category || defaultCategory || defaultCategoryId,
    memo: expense?.memo ?? '',
    date: expense?.date || defaultDate || localToday(),
    repeat: Boolean(expense?.recurring),
    highlighted: Boolean(expense?.highlighted),
    giftPerson: expense?.gift?.person || '',
  }));
  // 미니앱에서 넘어온 금액·메모는 미리 채워 두되 '입력한 것'으로 쳐서, 바깥을 눌러도 바로 닫히지 않아요.
  const [amount, setAmount] = useState(() => initial.amount || formatAmountField(defaultAmount));
  const amountValue = evaluateAmount(amount);
  const amountRef = useRef(null);
  const [category, setCategory] = useState(initial.category);
  const [memo, setMemo] = useState(() => initial.memo || defaultMemo || '');
  const [date, setDate] = useState(initial.date);
  const [repeat, setRepeat] = useState(initial.repeat);
  const [highlighted, setHighlighted] = useState(initial.highlighted);
  // 종류 칸(DESIGN.md 3.35): 카테고리마다 고른 종류를 창을 닫을 때까지 따로 기억해요({ 카테고리: 종류 }). 저장은 지금 고를 수 있는 종류만.
  // 처음 카테고리(수정하는 기록, 미니 경조사 장부에서 연 창)는 적힌 그대로, 새로 고른 카테고리는 기본 종류부터예요.
  const [subcategories, setSubcategories] = useState(() => (expense || defaultCategory ? { [initial.category]: expense?.subcategory || '' } : {}));
  const [giftPerson, setGiftPerson] = useState(initial.giftPerson);
  const pickedSubcategory = subcategories[category] ?? getDefaultSubcategory(category);
  const subcategory = getSubcategories(category, repeat || expense?.planned).some((item) => item.id === pickedSubcategory) ? pickedSubcategory : '';
  const [mounted, setMounted] = useState(false); // 열 때부터 있던 종류 칸은 펼치지 않아요
  useEffect(() => setMounted(true), []);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const dirty = amount !== initial.amount || category !== initial.category || memo !== initial.memo || date !== initial.date || repeat !== initial.repeat || highlighted !== initial.highlighted || Object.entries(subcategories).some(([id, value]) => value !== (id === initial.category ? expense?.subcategory || '' : getDefaultSubcategory(id))) || giftPerson !== initial.giftPerson;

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
    const amountError = amount ? getAmountError(value) : '금액을 적어 주세요.';
    if (amountError) { setError(''); amountRef.current.warn(amountError); return; }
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
      await onSave({ amount: value, category, memo: memo.trim(), date, repeat, highlighted, subcategory, giftPerson: isGift(category, subcategory) ? giftPerson : '' });
    } catch (err) {
      setError(friendlyMessage(err?.message) || '저장하지 못했어요.');
    } finally {
      setSaving(false);
    }
  };

  // 붙여넣기(DESIGN.md 3.33): 새 기록에만. 한 건이면 이 창의 칸을 바로 채우고, 여러 건이거나 읽지 못하면 붙여넣기 마법사로 바꿔요.
  const [pasteText, setPasteText] = useState(null); // null이면 평소 화면
  const [pasteReason, setPasteReason] = useState(''); // 마법사가 열린 이유
  const [filled, setFilled] = useState(null); // { note }: 붙여넣어 채운 뒤 안내
  // 채우면 포커스를 안내 글로 옮겨 읽어 줘요(금액 칸으로 옮기면 키패드가 올라와요).
  const filledRef = useRef(null);
  useEffect(() => { if (filled) filledRef.current?.focus(); }, [filled]);
  const readPasted = useCallback((text) => {
    const { min, max } = getExpenseDateRange();
    return markRecorded(parsePastedExpenses(text, { today: localToday(), minDate: min, maxDate: max, history }), history);
  }, [history]);
  // 바로 기록할 수 있는 한 건이면 이 창의 칸을 채우고 true
  const fillFrom = (items) => {
    if (items.length !== 1 || items[0].problem) return false;
    const [item] = items;
    setAmount(formatAmountField(item.amount));
    setCategory(item.category);
    setMemo(item.memo);
    setDate(item.date);
    setError('');
    setFilled({ note: [
      '붙여넣은 내용으로 채웠어요. 맞는지 확인해 주세요.',
      item.installment && `${item.installment}개월 할부는 전체 금액으로 채웠어요.`,
      item.recorded && `${formatDateLabel(item.date)}에 ${formatWon(item.amount)} 기록이 이미 있어요.`,
    ].filter(Boolean).join(' ') });
    setPasteText(null);
    return true;
  };
  const paste = async () => {
    // 아이폰은 누른 바로 그때만 '붙여넣기' 확인을 띄워요. 거절하거나 막혀 있으면 null로 두고 마법사로.
    let text = null;
    try { text = await navigator.clipboard.readText(); } catch { /* 직접 붙여넣기 */ }
    const items = readPasted(text ?? '');
    if (fillFrom(items)) return;
    setPasteReason(getPasteReason(text, items));
    setPasteText(items.length ? text : '');
  };

  // 매달 반복 안내: 반복일은 기록한 날짜에서 가져와요. 지난 자동 기록을 고칠 땐 반복일이 그대로예요.
  const recurring = expense?.recurring;
  const followsThis = !recurring || recurring.isLatest;
  const repeatDay = followsThis && date ? Number(date.slice(8)) : recurring?.day;
  const amountChanged = recurring && amountValue !== expense.amount;
  const contentChanged = recurring && (category !== expense.category || memo.trim() !== (expense.memo || '') || subcategory !== (expense.subcategory || ''));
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
    setMemo(suggestion.value);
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
    } else if (event.key === 'Delete' && activeSuggestion >= 0) {
      event.preventDefault();
      dismissSuggestion(suggestions[activeSuggestion]);
      setActiveSuggestion(Math.min(activeSuggestion, suggestions.length - 2)); // 지운 자리의 다음 메모로(마지막이면 그 앞, 없으면 -1)
    } else if (event.key === 'Escape') {
      event.stopPropagation();
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    }
  };

  const countsMemo = !planned && !repeat && !expense?.recurringId && !isGift(category, subcategory);
  const memoPlaceholder = isGift(category, subcategory) ? '첫째 딸 결혼' : '어디에 썼나요?';

  // 새 기록만 칸이 묶음별로 차례로 나타나요(form.less의 is-entering). 끝나면 떼어서, 나중에 생기는 안내·오류나 '직접 입력으로 돌아가기' 때는 되풀이하지 않아요.
  const [entering, setEntering] = useState(!expense);
  useEffect(() => {
    const timer = window.setTimeout(() => setEntering(false), 1000); // 등장(.62초)이 넉넉히 끝난 뒤
    return () => window.clearTimeout(timer);
  }, []);

  const pasting = pasteText !== null;
  const title = pasting ? '붙여넣기 마법사' : planned ? '지출 예정 수정하기' : expense ? '지출 수정하기' : '지출 추가하기';

  // PC(1200px 이상)는 넓은 시트에 좌우 두 칸(.sheet-col): 왼쪽 금액·카테고리, 오른쪽 메모부터 매달 반복까지, 추가하기는 두 칸 아래 가운데. 적는 순서와 Tab 순서는 한 줄일 때와 같아요.
  // 높이는 내용만큼(is-fit). 붙여넣기 마법사는 글을 고칠 때마다 목록이 달라져서 높이를 고정해요.
  return <BottomSheet className={`expense-sheet is-wide${pasting ? '' : ' is-fit'}${entering ? ' is-entering' : ''}`} labelledBy="expense-sheet-title" dismissible={!dirty && !pasteText} closeRef={closeRef} onClose={onClose}>
    {(close) => <>
      <div className="sheet-heading">
        <h2 id="expense-sheet-title">{title}</h2>
        <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
      </div>
      {pasting ? <PasteExpenses reason={pasteReason} onBack={() => setPasteText(null)} initialText={pasteText} read={readPasted} onTextChange={setPasteText} onPasted={(text) => fillFrom(readPasted(text))} onSave={onSaveMany} /> : <form className="expense-form" onSubmit={submit}>
        <div className="month-sheet-body">
          {filled && <p ref={filledRef} className="paste-filled" role="status" tabIndex={-1}>{filled.note}</p>}
          <div className="sheet-col">
            <AmountField ref={amountRef} id="expense-amount" label={planned ? '얼마가 나가나요?' : '얼마를 썼나요?'} value={amount} onChange={setAmount} autoFocus={!filled} headAction={!expense && <button type="button" className="paste-button" onClick={paste}><Icon name="wand" size={16} />클립보드 붙여넣기</button>} />
            <div className="field-label category-heading" id="expense-category-label">카테고리</div>
            <div className="category-picker" role="group" aria-labelledby="expense-category-label">
              {categories.map((item) => (
                <button
                  className={`category-choice${category === item.id ? ' is-selected' : ''}`}
                  key={item.id}
                  type="button"
                  aria-pressed={category === item.id}
                  onClick={() => setCategory(item.id)}
                  style={{ '--category-color': item.color }}
                >
                  <span className="category-choice-icon"><CategoryIcon name={item.icon} /></span>
                  <span>{item.label.split('·').map((part, index) => <Fragment key={part}>{index > 0 && <>·<wbr /></>}{part}</Fragment>)}</span>
                </button>
              ))}
            </div>
            {hasSubcategories(category) && <SubcategoryFields key={category} appear={mounted} category={category} repeat={repeat || expense?.planned} value={subcategory} person={giftPerson} onChange={(value) => setSubcategories((current) => ({ ...current, [category]: value }))} onPersonChange={setGiftPerson} history={history} />}
          </div>
          <div className="sheet-col">
            {/* 고정 지출은 횟수를 세지 않으니(DESIGN.md 3.6) 매달 반복이면 설명도 빼요. */}
            <div className="field-label memo-heading">
              <label htmlFor="expense-memo">메모 <span>선택</span></label>
              {countsMemo && <span id="expense-memo-count">같은 메모는 몇 번째인지 세어 드려요</span>}
            </div>
            <div className="memo-autocomplete" data-sheet-reveal>
              <input
                className="text-input"
                id="expense-memo"
                maxLength={200}
                placeholder={memoPlaceholder}
                value={memo}
                autoComplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-haspopup="grid"
                aria-describedby={`expense-memo-help${countsMemo ? ' expense-memo-count' : ''}`}
                aria-expanded={suggestionsOpen && suggestions.length > 0}
                aria-controls="expense-memo-options"
                aria-activedescendant={activeSuggestion >= 0 ? `memo-option-${activeSuggestion}` : undefined}
                onFocus={() => setSuggestionsOpen(true)}
                onBlur={() => { setSuggestionsOpen(false); setActiveSuggestion(-1); }}
                onKeyDown={handleMemoKeyDown}
                onChange={(event) => { setMemo(event.target.value); setSuggestionsOpen(true); setActiveSuggestion(-1); }}
              />
              <span className="sr-only" id="expense-memo-help">{memoHistory.length > 0 && '위아래 방향키로 이전 메모를 고르고, Delete로 목록에서 지울 수 있어요.'}</span>
              {suggestionsOpen && suggestions.length > 0 && (
                <div className="memo-suggestions" id="expense-memo-options" role="grid" aria-label="이전 메모">
                  {suggestions.map((suggestion, index) => (
                    <div className="memo-suggestion-row" key={suggestion.value} role="row">
                      <button
                        className={`memo-suggestion${activeSuggestion === index ? ' is-active' : ''}`}
                        id={`memo-option-${index}`}
                        type="button"
                        role="gridcell"
                        tabIndex={-1}
                        aria-selected={activeSuggestion === index}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => selectSuggestion(suggestion)}
                      >
                        <span>{suggestion.value}</span><small>{getCategory(suggestion.category).label}</small>
                      </button>
                      <button
                        className="memo-suggestion-delete"
                        type="button"
                        role="gridcell"
                        tabIndex={-1}
                        aria-label={`${suggestion.value} 자동완성 항목 지우기`}
                        {...tip('자동완성 목록에서 지우기')}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => dismissSuggestion(suggestion)}
                      >×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* 형광펜은 기록 한 건에만 칠해요. 반복 규칙만 고치는 '지출 예정 수정하기'에는 없어요. */}
            {!planned && (
              <div className="repeat-field">
                <label className="repeat-toggle is-inline-hint" htmlFor="expense-highlight">
                  {highlighted && <small className="repeat-hint" id="expense-highlight-hint">{repeat ? '달력과 목록에서 이번 기록에만 칠해요' : '달력과 목록에 칠해서 눈에 띄게 해요'}</small>}
                  <span id="expense-highlight-name">{highlighted ? <mark>형광펜</mark> : '형광펜'}</span>
                  <input id="expense-highlight" type="checkbox" role="switch" checked={highlighted} onChange={(event) => setHighlighted(event.target.checked)} aria-labelledby="expense-highlight-name" aria-describedby={highlighted ? 'expense-highlight-hint' : undefined} />
                  <i aria-hidden="true" />
                </label>
              </div>
            )}
            <label className="field-label" htmlFor="expense-date">{planned ? '날짜 (매달 이 날)' : '날짜'}</label><input className="text-input" id="expense-date" type="date" min={dateRange.min} max={dateRange.max} value={date} onChange={(event) => setDate(event.target.value)} />
            <div className="repeat-field">
              <label className="repeat-toggle is-inline-hint" htmlFor="expense-repeat">
                {repeatHint && <small className="repeat-hint" id="expense-repeat-hint">{repeatHint}</small>}
                <span id="expense-repeat-name">매달 반복</span>
                <input id="expense-repeat" type="checkbox" role="switch" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} aria-labelledby="expense-repeat-name" aria-describedby={repeatHint ? 'expense-repeat-hint' : undefined} />
                <i aria-hidden="true" />
              </label>
            </div>
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <div className="expense-sheet-actions"><button className="button-primary" type="submit" disabled={saving}>{saving ? '저장 중…' : expense ? '수정한 내용 저장' : '추가하기'}</button></div>
        </div>
      </form>}
    </>}
  </BottomSheet>;
};

export default ExpenseDialog;
