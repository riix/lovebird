import { Fragment, useEffect, useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import ConfirmDialog from '../common/ConfirmDialog.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import { getCategory } from '../../constants/categories.js';
import { formatCurrency } from '../../utils/currency.js';
import { formatDay, localToday } from '../../utils/month.js';
import AnniversaryNames from '../anniversary/AnniversaryNames.jsx';
import { addDays } from '../../utils/anniversary.js';
import { collapseOut, flashHighlight, prefersReducedMotion } from '../../utils/motion.js';
import { tip, tipWhenCut } from '../../utils/tooltip.js';
import { focusStatic, isUsingKeyboard } from '../../hooks/useFocusReturn.js';
import useHoldToCopy from '../../hooks/useHoldToCopy.js';
import copyText from '../../utils/copyText.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const toUtc = (date) => Date.parse(`${date}T00:00:00Z`);
const formatMonthDay = (time) => {
  const day = new Date(time);
  return `${day.getUTCMonth() + 1}/${day.getUTCDate()}`;
};
// 날짜 머리말: '12. 16(수)', 오늘·어제는 ' · 오늘' / ' · 어제'를 붙여요.
const formatDayHeading = (date) => {
  const today = localToday();
  const relative = date === today ? '오늘' : date === addDays(today, -1) ? '어제' : '';
  return { label: formatDay(date), relative };
};

// Label for the empty days between a newer and an older date group, or null when the days are consecutive.
// 오래된순이면 두 날짜 순서가 바뀌어 와도 같은 구간을 돌려줘요.
const getGapLabel = (dateA, dateB) => {
  const [olderDate, newerDate] = dateA < dateB ? [dateA, dateB] : [dateB, dateA];
  const first = toUtc(olderDate) + DAY_MS;
  const last = toUtc(newerDate) - DAY_MS;
  if (first > last) return null;
  const range = first === last ? formatMonthDay(first) : `${formatMonthDay(first)} ~ ${formatMonthDay(last)}`;
  return `${range} 지출 내역 없음`;
};

// 꾹 눌러 복사하는 한 줄: '12/24 외식 65,830원'. 메모가 없으면 카테고리 이름, 아직 안 나간 고정 지출은 '(나갈 예정)'을 붙여요. 모양을 바꾸면 붙여넣기(utils/pasteExpense.js의 COPIED)도 함께 고쳐요.
const getCopyLine = (expense) => `${formatMonthDay(toUtc(expense.date))} ${expense.merchant || getCategory(expense.category).label} ${formatCurrency(expense.amount)}원${expense.planned ? ' (나갈 예정)' : ''}`;

// 고정 지출 표시: 메모 옆 작은 ↻. 누르면 '매달 5일 반복 중 · 반복 끄기' 말풍선(부부 둘 다 끌 수 있어요).
const RecurringMark = ({ recurring, label, onStop }) => {
  const [open, setOpen] = useState(false);
  const [stopping, setStopping] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => { if (!ref.current?.contains(event.target)) setOpen(false); };
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onPointer); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const stop = async () => {
    setStopping(true);
    try { await onStop(recurring.id); } finally { setStopping(false); setOpen(false); }
  };
  return (
    <span className="recurring-mark" ref={ref}>
      <button type="button" className="recurring-button" {...tip('매달 자동으로 기록돼요')} aria-label={`${label} 매달 반복 중`} aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <Icon name="repeat" size={14} strokeWidth={2} />
      </button>
      {open && (
        <span className="recurring-popover" role="dialog" aria-label="매달 반복">
          <span>매달 {recurring.day}일 반복 중</span>
          {onStop && <button type="button" onClick={stop} disabled={stopping}>반복 끄기</button>}
        </span>
      )}
    </span>
  );
};

// 대시보드 지출 목록과 지출 내역 페이지가 함께 쓰는 날짜별 지출 묶음.
// '12. 16(수) · 오늘' 머리말(오른쪽에 그날 합계) 아래로 항목: 카테고리 아이콘, 메모, '●이름 · 카테고리 18:38', 금액.
// 형광펜을 켠 지출(highlighted)은 메모에 형광 그린 형광펜을 칠해요(<mark>).
// 그 달 같은 곳에서 두 번 넘게 썼으면(visit) 메모 옆에 '· 3번째'. 메모가 길어 잘려도 횟수는 남아요.
// 본인 지출은 수정하고 지울 수 있어요. planned(이번 달 남은·다음 달 예정 고정 지출) 항목은 흐리게, 본인 것은 '수정·반복 끄기', 상대방 것은 ↻ 말풍선(반복 끄기)만.
// days: [[date, rows], ...] 보여줄 순서대로. flat이면 날짜 머리말 없이 rows를 그 순서대로 한 줄씩(날짜는 줄 안에). dayTotals: 날짜별 합계(없으면 rows 합계).
// labelPlanned: 나갈 예정만 있는 날 머리말에 ' · 나갈 예정'(기본은 showGaps와 같음). 모두 예정인 다음 달 목록에는 붙이지 않아요.
// data-reveal: 감싼 쪽이 useRevealOnScroll로 화면에 들어올 때 차례로 떠오르게 해요(대시보드·지출 내역 공통).
// dayNotes: 날짜별 기념일({ date: [{ name: '엄마 생신', kind: 'birthday', holiday: false }] }), 머리말에 ' · (케이크 아이콘) 엄마 생신'으로 붙여요.
// highlightId: 방금 기록한 지출 id. 목록에 있으면 그 자리로 스크롤하고 옅은 초록으로 잠깐 빛나요(키보드로 쓰는 중이면 포커스도).
// selectedDate: 달력에서 고른 날. 그날 머리말을 초록 알약으로 감싸고, flat이면 그날 지출의 날짜 글자를 초록으로 써요(지출 내역).
// onOpenCategory(카테고리 id, 'YYYY-MM'): 있으면 왼쪽 카테고리 아이콘이 버튼이 되어 그 지출이 있는 달의 카테고리 상세 시트를 열어요.
// onNotify(문구): 있으면 휴대폰에서 줄을 꾹 눌렀다 뗄 때 한 줄로 복사하고 알려요(DESIGN.md 3.30).
const ExpenseDayList = ({ days, dayTotals = {}, dayNotes = {}, showGaps = false, labelPlanned = showGaps, flat = false, highlightId = null, selectedDate = null, onEditExpense, onDeleteExpense, onStopRecurring, onOpenCategory, onNotify }) => {
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [stopTarget, setStopTarget] = useState(null); // 다음 달 예정 항목의 '반복 끄기'
  const holdToCopy = useHoldToCopy(Boolean(onNotify));
  const copyRow = async (expense) => onNotify(await copyText(getCopyLine(expense)) ? '복사했어요.' : '복사하지 못했어요. 다시 해 주세요.');
  const rowNodes = useRef(new Map());
  const rowRef = (id) => (node) => { if (node) rowNodes.current.set(id, node); else rowNodes.current.delete(id); };

  // 반복 항목이면 확인 = '반복도 끄고 지우기', 옆 버튼 = '이 지출만'.
  // 서버에서 지워지면 목록에서 빼기 직전에(beforeRemove) 확인 창을 닫고, 그 줄이 눈앞에서 옅어지며 접혀요.
  // 그날의 마지막 한 건이면 날짜 머리말까지 함께 접혀요.
  // 키보드로 지웠으면 그 줄이 화면에서 빠진 다음, 다음 줄(없으면 앞 줄, 그것도 없으면 화면 제목)로 포커스를 옮겨요.
  const focusAfterDelete = useRef(null);
  useEffect(() => {
    const next = focusAfterDelete.current;
    if (!next || next.row.isConnected) return;
    focusAfterDelete.current = null;
    focusStatic(next.node);
  }, [days]);

  const handleConfirmDelete = async (alsoStopRecurring = Boolean(deleteTarget?.recurring)) => {
    if (!deleteTarget || deleting) return;
    const targetId = deleteTarget.id;
    setDeleting(true);
    try {
      await onDeleteExpense(targetId, {
        alsoStopRecurring,
        beforeRemove: async () => {
          setDeleteTarget(null);
          const row = rowNodes.current.get(targetId);
          if (row && isUsingKeyboard()) {
            const rows = [...document.querySelectorAll('.main-area .history-row')];
            const at = rows.indexOf(row);
            focusAfterDelete.current = { row, node: rows[at + 1] || rows[at - 1] || document.querySelector('.main-area h1') };
          }
          const day = row?.closest('.history-day');
          const onlyRow = day && !day.classList.contains('is-flat') && day.querySelectorAll('.history-row').length === 1;
          await collapseOut(onlyRow ? day : row);
        },
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // 방금 기록한 항목: 기록 창이 닫히며 본문 스크롤이 제자리로 돌아온 뒤(scrollLock) 그 항목으로 옮겨 가요.
  useEffect(() => {
    if (!highlightId) return undefined;
    let frame = 0;
    let tries = 0;
    const run = () => {
      const node = rowNodes.current.get(highlightId);
      if (!node) return;
      if (document.body.style.position === 'fixed' && tries < 90) { tries += 1; frame = requestAnimationFrame(run); return; }
      const rect = node.getBoundingClientRect();
      const nav = document.querySelector('.mobile-nav');
      const bottom = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect().top : window.innerHeight;
      if (rect.top < 72 || rect.bottom > bottom) node.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
      flashHighlight(node);
      if (isUsingKeyboard()) node.focus({ preventScroll: true });
    };
    frame = requestAnimationFrame(run);
    return () => cancelAnimationFrame(frame);
  }, [highlightId]);

  // 한 줄. withDate(고액순처럼 날짜 묶음이 없을 때)면 시간 자리에 날짜('12. 10(수)')를 보여요.
  const renderRow = (expense, withDate = false) => {
    const item = getCategory(expense.category);
    const hasMemo = expense.merchant && expense.merchant !== item.label;
    return (
      <article className={`history-row${expense.person === 'partner' ? ' is-partner' : expense.person === 'gone' ? ' is-gone' : ''}${expense.planned ? ' is-planned' : ''}`} key={expense.id} ref={rowRef(expense.id)} tabIndex={expense.id === highlightId ? -1 : undefined} data-reveal {...holdToCopy(() => copyRow(expense))}>
        {onOpenCategory
          ? <button type="button" className="category-mark" style={{ '--category-color': item.color }} {...tip(`${item.label} 자세히 보기`)} aria-label={`${item.label} 자세히 보기`} aria-haspopup="dialog" onClick={() => onOpenCategory(item.id, expense.date.slice(0, 7))}><CategoryIcon name={item.icon} size={19} /></button>
          : <span className="category-mark" style={{ '--category-color': item.color }}><CategoryIcon name={item.icon} size={19} /></span>}
        <div className="expense-main">
          <div className="expense-title">
            <b {...tipWhenCut(expense.merchant || item.label)}>{expense.highlighted ? <mark>{expense.merchant || item.label}</mark> : expense.merchant || item.label}</b>
            {expense.visit && <small className="expense-visit">· {expense.visit}번째</small>}
            {expense.recurring && <RecurringMark recurring={expense.recurring} label={expense.merchant || item.label} onStop={onStopRecurring} />}
          </div>
          <span>
            <span className="expense-person"><i aria-hidden="true" />{expense.name}</span>
            {hasMemo && <> · {item.label}</>}
            {(withDate || expense.time) && <> <time className={`expense-time${withDate && expense.date === selectedDate ? ' is-selected' : ''}`}>{withDate ? formatDayHeading(expense.date).label : expense.time}</time></>}
          </span>
        </div>
        <div className="expense-side">
          <b className="expense-amount">{formatCurrency(expense.amount)}<small>원</small></b>
          {expense.person === 'me' && expense.planned && onEditExpense && (
            <div className="row-actions">
              <button onClick={() => onEditExpense(expense)} aria-label={`${expense.merchant} 예정 수정`}>수정</button>
              <button onClick={() => setStopTarget(expense)} aria-label={`${expense.merchant} 반복 끄기`}>반복 끄기</button>
            </div>
          )}
          {expense.person === 'me' && !expense.planned && onEditExpense && (
            <div className="row-actions">
              <button onClick={() => onEditExpense(expense)} aria-label={`${expense.merchant} 수정`}>수정</button>
              <button onClick={() => setDeleteTarget(expense)} aria-label={`${expense.merchant} 지우기`}>지우기</button>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <>
      {flat ? (
        <div className="history-day is-flat">
          <div className="history-rows">{days.flatMap(([, rows]) => rows).map((expense) => renderRow(expense, true))}</div>
        </div>
      ) : days.map(([date, rows], index) => {
        // 나갈 예정만 있는 날(이번 달 남은 반복일)은 '예정'으로 표시하고, 그 앞뒤로 빈 날 구간을 붙이지 않아요.
        const plannedOnly = rows.every((item) => item.planned);
        const newerPlannedOnly = index > 0 && days[index - 1][1].every((item) => item.planned);
        const gapLabel = showGaps && index > 0 && !plannedOnly && !newerPlannedOnly ? getGapLabel(days[index - 1][0], date) : null;
        const total = dayTotals[date] ?? rows.reduce((sum, item) => sum + (plannedOnly || !item.planned ? item.amount : 0), 0);
        const heading = formatDayHeading(date);
        if (plannedOnly && labelPlanned) heading.relative = '나갈 예정';
        return (
          <Fragment key={date}>
            {gapLabel && <div className="history-gap" role="separator" data-reveal><b aria-hidden="true">...</b><span>{gapLabel}</span></div>}
            <div className={`history-day${date === selectedDate ? ' is-selected' : ''}`} data-date={date}>
              <div className="history-date" data-reveal>
                <h3 aria-current={date === selectedDate ? 'date' : undefined}>{heading.label}{heading.relative && <span> · {heading.relative}</span>}<AnniversaryNames items={dayNotes[date]} withIcons /></h3>
                <small>{formatCurrency(total)}원</small>
              </div>
              <div className="history-rows">
                {rows.map((expense) => renderRow(expense))}
              </div>
            </div>
          </Fragment>
        );
      })}
      {stopTarget && (
        <ConfirmDialog
          title="반복을 끌까요?"
          message="다음 기록부터 자동 기록하지 않아요. 이미 기록된 지출은 남아요."
          confirmLabel="반복 끄기"
          onCancel={() => { if (!deleting) setStopTarget(null); }}
          onConfirm={async () => {
            if (deleting) return;
            setDeleting(true);
            try { await onStopRecurring(stopTarget.recurring.id); setStopTarget(null); } finally { setDeleting(false); }
          }}
        />
      )}
      {deleteTarget && (deleteTarget.recurring ? (
        <ConfirmDialog
          title="이 지출만 지울까요, 반복도 끌까요?"
          message="반복을 끄면 다음 달부터 자동 기록하지 않아요. 지운 기록은 되돌릴 수 없어요."
          extraLabel="이 지출만"
          onExtra={() => handleConfirmDelete(false)}
          confirmLabel="반복도 끄기"
          onCancel={() => { if (!deleting) setDeleteTarget(null); }}
          onConfirm={() => handleConfirmDelete(true)}
        />
      ) : (
        <ConfirmDialog
          title="이 지출을 지울까요?"
          message="지운 기록은 되돌릴 수 없어요."
          onCancel={() => { if (!deleting) setDeleteTarget(null); }}
          onConfirm={() => handleConfirmDelete(false)}
        />
      ))}
    </>
  );
};

export default ExpenseDayList;
