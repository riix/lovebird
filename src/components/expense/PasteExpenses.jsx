import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import { categories } from '../../constants/categories.js';
import { formatCurrency } from '../../utils/currency.js';
import { friendlyMessage } from '../../utils/errors.js';
import { formatDay } from '../../utils/month.js';
import { MAX_LENGTH } from '../../utils/pasteExpense.js';

// 카드 문자 예시(이름·금액은 지어낸 것)
const PLACEHOLDER = '스타벅스 강남점\n5,600원\n홍길동 님, 현대카드 승인 일시불, 12/24 16:42';

// 붙여넣기 마법사(DESIGN.md 3.33): 맨 위에 열린 이유(reason)와 돌아가기(onBack), 글을 넣으면 아래에 찾은 지출이 바로 나오고, 고른 것만 한 번에 기록해요.
// 날짜·금액이 틀리면 위의 글을 고치고, 쓴 곳·카테고리는 줄에서 바로 고쳐요. 글을 고치면 줄에서 고친 것은 처음으로 돌아가요.
// 손으로 붙여넣은 글이 한 건이면 지출 기록 창으로 넘겨 채워요(12/24 사용자). 적는 도중에는 넘기지 않아요.
// read(text): 찾은 지출 목록, onPasted(text): 채웠으면 true, onSave(items, onSaved): 하나씩 저장하고 저장될 때마다 onSaved(id)
// 한 번에 들어온 글인지: 붙여넣기, 또는 휴대폰 자판의 클립보드 추천(붙여넣기로 알려 주지 않아서 여러 줄이 한꺼번에 들어오면 같은 것으로 봐요).
const isPasted = (event, before) => event.nativeEvent.inputType === 'insertFromPaste'
  || (event.target.value.length - before.length >= 10 && event.target.value.split('\n').length > before.split('\n').length);

const PasteExpenses = ({ reason, onBack, initialText, read, onTextChange, onPasted, onSave }) => {
  const [text, setText] = useState(initialText);
  const [edits, setEdits] = useState({}); // id → { on, memo, category }
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // 빈 채로 열리면 글 칸에(이유는 글 칸 설명으로 읽어 줘요), 찾은 지출이 있으면 이유에 포커스를 둬요.
  const reasonRef = useRef(null);
  useEffect(() => { if (initialText) reasonRef.current?.focus(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const items = useMemo(() => read(text).map((item) => ({ on: !item.recorded, ...item, ...edits[item.id] })), [read, text, edits]);
  const chosen = items.filter((item) => item.on && !item.problem);
  const edit = (id, change) => setEdits((current) => ({ ...current, [id]: { ...current[id], ...change } }));

  const save = async () => {
    setSaving(true);
    setError('');
    try {
      await onSave(chosen, (id) => edit(id, { on: false }));
    } catch (err) {
      setError(friendlyMessage(err?.message) || '저장하지 못했어요.');
    } finally {
      setSaving(false);
    }
  };

  const changeText = (event) => {
    const next = event.target.value;
    if (isPasted(event, text) && onPasted(next)) return;
    setText(next);
    setEdits({});
    setError('');
    onTextChange(next);
  };

  return (
    <div className="month-sheet-body">
      <div className="sheet-col is-pinned">
        {/* 돌아가기는 지출 기록 창의 '클립보드 붙여넣기'와 같은 자리·모양(12/25 사용자). 라벨 줄도 금액 칸과 같은 말·모양(.amount-head)이라 머리가 이어져요 */}
        <div className="amount-head">
          <p className="field-label">얼마를 썼나요?</p>
          <button type="button" className="paste-button" disabled={saving} onClick={onBack}><Icon name="reset" size={16} />직접 입력으로 돌아가기</button>
        </div>
        <p ref={reasonRef} className="paste-reason" id="paste-reason" tabIndex={-1}>{reason}</p>
        <p className="paste-scope" id="paste-scope">카드 승인 문자와 알림, 앱에서 복사한 지출만 읽어요. 금액·쓴 곳·날짜·카테고리를 채워 드려요.</p>
        <textarea
          className="text-input paste-text"
          aria-label="카드 문자"
          aria-describedby="paste-reason paste-scope"
          placeholder={PLACEHOLDER}
          maxLength={MAX_LENGTH}
          value={text}
          disabled={saving}
          autoFocus={!initialText}
          onChange={changeText}
        />
      </div>
      <div className="sheet-col">
        <p className="paste-note" role="status">
          {items.length ? `지출 ${items.length}건을 찾았어요. 맞는지 확인해 주세요.` : text.trim() ? '카드 문자를 찾지 못했어요. 금액과 ‘승인’이나 ‘결제’ 같은 말이 함께 있는지 확인해 주세요.' : '카드 승인 문자나 알림을 붙여넣어 주세요. 여러 건을 한꺼번에 넣어도 돼요. 붙여넣은 글은 이 기기 안에서만 읽어요.'}
        </p>
        {items.length > 0 && (
          <ul className="paste-list">
            {items.map((item) => (
              <li key={item.id} className={`paste-row${item.problem || !item.on ? ' is-off' : ''}`}>
                <label className="news-check">
                  <input type="checkbox" checked={item.on && !item.problem} disabled={Boolean(item.problem) || saving} onChange={(event) => edit(item.id, { on: event.target.checked })} />
                  <i aria-hidden="true"><Icon name="check" size={16} strokeWidth={3} /></i>
                  <span className="paste-row-main">
                    <span>{formatDay(item.date)}{item.installment && ` · ${item.installment}개월 할부`}</span>
                    {item.amount > 0 && <b>{formatCurrency(item.amount)}<small>원</small></b>}
                  </span>
                </label>
                {item.problem
                  ? <p className="paste-row-hint">{item.memo && `${item.memo} · `}{item.problem}</p>
                  : (
                    <>
                      <div className="paste-row-fields">
                        <input className="text-input" aria-label="메모" placeholder="어디에 썼나요?" maxLength={200} value={item.memo} disabled={saving} onChange={(event) => edit(item.id, { memo: event.target.value })} />
                        <select className="text-input" aria-label="카테고리" value={item.category} disabled={saving} onChange={(event) => edit(item.id, { category: event.target.value })}>
                          {categories.map((category) => <option key={category.id} value={category.id}>{category.label}</option>)}
                        </select>
                      </div>
                      {item.recorded && <p className="paste-row-hint">같은 날 같은 금액이 이미 있어요</p>}
                    </>
                  )}
              </li>
            ))}
          </ul>
        )}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="expense-sheet-actions">
        <button className="button-primary" type="button" disabled={saving || !chosen.length} onClick={save}>{saving ? '저장 중…' : chosen.length ? `${chosen.length}건 기록하기` : '기록하기'}</button>
      </div>
    </div>
  );
};

export default PasteExpenses;
