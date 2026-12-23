import { useMemo, useState } from 'react';
import BottomSheet from '../common/BottomSheet.jsx';
import SortTabs from '../common/SortTabs.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import Icon from '../layout/Icon.jsx';
import AnniversaryMark from './AnniversaryMark.jsx';
import { ANNIVERSARY_KINDS, ANNIVERSARY_NAME_MAX_LENGTH, START_YEAR_MIN, addDays, formatCount, formatMonthDay, getOccurrences, getStartDate } from '../../utils/anniversary.js';
import { localToday, weekdayOf } from '../../utils/month.js';
import { friendlyMessage } from '../../utils/errors.js';
import { formatAmountField } from '../../utils/currency.js';

const CALENDAR_OPTIONS = [{ value: 'solar', label: '양력' }, { value: 'lunar', label: '음력' }];
const MONTHS = Array.from({ length: 12 }, (_, index) => index + 1);
const MAX_AMOUNT = 999999999;
// 연도 칸이 무엇을 묻는지: 종류마다 달라요.
const YEAR_LABELS = { birthday: '태어난 해', wedding: '결혼한 해', memorial: '돌아가신 해', other: '시작한 해' };
const COUNT_EXAMPLES = { birthday: '몇 번째 생일', wedding: '몇 주년', memorial: '몇 주기', other: '몇 주년' };

// 기념일 등록·수정 창(설정). 이름·종류·양력/음력·연도(선택)·월일·예상 금액(선택). 수정이면 아래에 삭제.
const AnniversaryEditSheet = ({ anniversary, onSave, onDelete, onClose }) => {
  const [name, setName] = useState(anniversary?.name || '');
  const [kind, setKind] = useState(anniversary?.kind || 'birthday');
  const [isLunar, setIsLunar] = useState(Boolean(anniversary?.isLunar));
  const [year, setYear] = useState(anniversary?.startYear ? String(anniversary.startYear) : '');
  const [month, setMonth] = useState(anniversary?.month || Number(localToday().slice(5, 7)));
  const [day, setDay] = useState(anniversary?.day || Number(localToday().slice(8)));
  const [amount, setAmount] = useState(formatAmountField(anniversary?.expectedAmount));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // 음력은 30일까지, 양력은 그달 날수(2월은 29일까지, 없는 해는 말일)
  const maxDay = isLunar ? 30 : new Date(Date.UTC(2024, month, 0)).getUTCDate();
  const safeDay = Math.min(day, maxDay);
  const dirty = name !== (anniversary?.name || '') || kind !== (anniversary?.kind || 'birthday') || year !== String(anniversary?.startYear || '');
  const thisYear = Number(localToday().slice(0, 4));
  const yearValid = !year || (Number(year) >= START_YEAR_MIN && Number(year) <= thisYear);
  const startYear = year && yearValid ? Number(year) : null;

  // 다음에 돌아오는 날(양력): '다음은 12월 27일(일)이에요 · 10주년'
  const next = useMemo(() => {
    const today = localToday();
    const [first] = getOccurrences([{ id: 'preview', name, kind, startYear, month, day: safeDay, isLunar }], today, addDays(today, 400), { holidays: false });
    return first || null;
  }, [name, kind, startYear, month, safeDay, isLunar]);

  const nextCount = next && formatCount(next);
  const startDate = getStartDate({ startYear, month, day: safeDay, isLunar });

  const submit = async (event, close) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) { setError('이름을 입력해 주세요.'); return; }
    if (!yearValid) { setError(`연도는 ${START_YEAR_MIN}년부터 올해까지 네 자리로 적어 주세요.`); return; }
    const expectedAmount = amount ? Number(amount.replaceAll(',', '')) : null;
    if (expectedAmount !== null && (!Number.isSafeInteger(expectedAmount) || expectedAmount < 1 || expectedAmount > MAX_AMOUNT)) { setError('예상 금액을 다시 확인해 주세요.'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave({ name: trimmed, kind, startYear, month, day: safeDay, isLunar, expectedAmount });
      close();
    } catch (err) {
      setError(friendlyMessage(err?.message) || '저장하지 못했어요.');
      setSaving(false);
    }
  };

  return (
    <BottomSheet className="expense-sheet anniversary-edit-sheet" labelledBy="anniversary-edit-title" dismissible={!dirty} onClose={onClose}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="anniversary-edit-title">{anniversary ? '기념일 수정' : '기념일 추가'}</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <form className="expense-form" onSubmit={(event) => submit(event, close)}>
            <div className="month-sheet-body">
              <label className="field-label" htmlFor="anniversary-name">이름</label>
              <input className="text-input" id="anniversary-name" maxLength={ANNIVERSARY_NAME_MAX_LENGTH} placeholder="예: 엄마 생신, 결혼기념일" autoComplete="off" value={name} onChange={(event) => setName(event.target.value)} />
              <div className="field-label" id="anniversary-kind-label">종류</div>
              <div className="anniversary-kinds" role="group" aria-labelledby="anniversary-kind-label">
                {ANNIVERSARY_KINDS.map((item) => (
                  <button key={item.id} type="button" className={`anniversary-kind${kind === item.id ? ' is-selected' : ''}`} aria-pressed={kind === item.id} onClick={() => setKind(item.id)}>
                    <AnniversaryMark kind={item.id} size={28} />{item.label}
                  </button>
                ))}
              </div>
              <div className="anniversary-date-head"><div className="field-label">날짜 <span>매년 · 연도는 선택</span></div><SortTabs options={CALENDAR_OPTIONS} value={isLunar ? 'lunar' : 'solar'} onChange={(value) => setIsLunar(value === 'lunar')} label="양력·음력" /></div>
              <div className="anniversary-date">
                <input className="text-input" inputMode="numeric" autoComplete="off" maxLength={4} placeholder="연도" aria-label={`${YEAR_LABELS[kind]}(선택)`} aria-describedby="anniversary-year-hint" value={year} onChange={(event) => setYear(event.target.value.replace(/\D/g, '').slice(0, 4))} />
                <select className="text-input" aria-label="월" value={month} onChange={(event) => setMonth(Number(event.target.value))}>
                  {MONTHS.map((value) => <option key={value} value={value}>{value}월</option>)}
                </select>
                <select className="text-input" aria-label="일" value={safeDay} onChange={(event) => setDay(Number(event.target.value))}>
                  {Array.from({ length: maxDay }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{value}일</option>)}
                </select>
              </div>
              {next && (
                <p className="repeat-hint">
                  다음은 {next.date.slice(0, 4) !== localToday().slice(0, 4) && `${next.date.slice(0, 4)}년 `}{formatMonthDay(next.date)}({weekdayOf(next.date)})이에요
                  {nextCount && ` · ${nextCount}`}
                  {isLunar && ' · 윤달은 평달 기준'}
                </p>
              )}
              <p className="repeat-hint" id="anniversary-year-hint">
                {isLunar && startDate
                  ? `양력으로는 ${startDate.slice(0, 4)}년 ${formatMonthDay(startDate)}이에요`
                  : !startYear && `${YEAR_LABELS[kind]}를 적으면 ${COUNT_EXAMPLES[kind]}인지도 보여드려요`}
              </p>
              <label className="field-label" htmlFor="anniversary-amount">예상 지출 <span>선택</span></label>
              <div className="amount-input-wrap anniversary-amount">
                <input id="anniversary-amount" inputMode="numeric" autoComplete="off" placeholder="0" value={amount} onChange={(event) => setAmount(formatAmountField(event.target.value.replace(/\D/g, '').replace(/^0+/, '').slice(0, 9)))} />
                <span>원</span>
              </div>
              <p className="repeat-hint">그 달에 미리 알려드려요. 쓴 돈 합계에는 넣지 않아요.</p>
              {error && <p className="form-error" role="alert">{error}</p>}
              <div className="expense-sheet-actions anniversary-actions">
                {anniversary && <button type="button" className="button-secondary" onClick={() => setConfirmDelete(true)} disabled={saving}>삭제</button>}
                <button className="button-primary" type="submit" disabled={saving}>{saving ? '저장 중…' : anniversary ? '고친 내용 저장' : '등록하기'}</button>
              </div>
            </div>
          </form>
          {confirmDelete && (
            <ConfirmDialog
              title="이 기념일을 지울까요?"
              message="두 사람 모두에게서 지워져요. 연결한 지출은 남아요."
              onCancel={() => setConfirmDelete(false)}
              onConfirm={() => { setConfirmDelete(false); close(() => onDelete(anniversary.id)); }}
            />
          )}
        </>
      )}
    </BottomSheet>
  );
};

export default AnniversaryEditSheet;
