import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import AnniversaryCalendar from './AnniversaryCalendar.jsx';
import AnniversaryMark from './AnniversaryMark.jsx';
import useSlidingPill from '../../hooks/useSlidingPill.js';
import { formatCurrency } from '../../utils/currency.js';
import { formatCount, formatDday, formatOccurrenceDate } from '../../utils/anniversary.js';
import { onRovingKeyDown, rovingTabIndex } from '../../utils/rovingFocus.js';

const VIEWS = [{ value: 'list', label: '목록으로 보기' }, { value: 'calendar', label: '달력으로 보기' }];

// 'D-12' 강조 표시: 가족 기념일은 보라, 매년 챙기는 날은 빨강.
export const Dday = ({ occurrence, today }) => (
  <em className={`anniversary-dday${occurrence.holiday ? ' is-holiday' : ''}`}>{formatDday(occurrence.date, today)}</em>
);

// 이름 아래 줄(대시보드 줄·기념일 시트·설정 목록): '12.20 (일, 음력 11.12) · D-3'.
// 연도를 적은 생일·제사는 디데이 대신 '· 70번째 생신'·'· 5주기', 당일에만 '오늘'도 함께. 좁으면 ' · ' 사이에서만 줄을 바꿔요.
export const AnniversaryMeta = ({ occurrence, today }) => {
  const count = formatCount(occurrence);
  const showDday = count ? occurrence.date === today : occurrence.date >= today;
  const meta = [
    formatOccurrenceDate(occurrence),
    showDday && <Dday occurrence={occurrence} today={today} />,
    count,
  ].filter(Boolean);
  return <span className="anniversary-meta">{meta.map((part, index) => <Fragment key={index}><span>{part}{index < meta.length - 1 && ' ·'}</span> </Fragment>)}</span>;
};

// 기념일 한 줄: 종류 표시, 이름과 날짜, 오른쪽 예상 금액.
export const AnniversaryRow = ({ occurrence, today }) => {
  // 지난 기념일(오늘 이전)은 예상 금액을 보여주지 않아요.
  const isPast = occurrence.date < today;
  return (
    <article className={`anniversary-row${isPast ? ' is-past' : ''}`}>
      <AnniversaryMark kind={occurrence.kind} />
      <div className="anniversary-row-main">
        <b>{occurrence.name}</b>
        <AnniversaryMeta occurrence={occurrence} today={today} />
      </div>
      {!isPast && occurrence.expectedAmount > 0 && <span className="anniversary-expected">예상<b>{formatCurrency(occurrence.expectedAmount)}원</b></span>}
    </article>
  );
};

// 예상 합계는 오늘 이후 기념일만 세요.
export const sumExpected = (rows, today) => rows.reduce((total, row) => total + (row.date >= today ? row.expectedAmount || 0 : 0), 0);

// 기념일 시트(DESIGN.md 3.18): 달마다 묶어 머리에 개수·예상 합계, 맨 아래 '기념일 관리'(설정).
// 예상 금액은 쓴 돈이 아니라 합계에 넣지 않아요.
// 합계 아래 탭으로 '목록으로 보기'(기본)와 '달력으로 보기'(한 달씩)를 바꿔요. 열 때마다 목록부터. 합계는 보기와 상관없이 시트 전체 금액이에요.
const AnniversarySheet = ({ title, occurrences, anniversaries, holidays, month, today, onClose }) => {
  const [view, setView] = useState('list');
  const { containerRef, pillRef } = useSlidingPill({ target: '.is-active', deps: [view] });
  const groups = occurrences.reduce((result, item) => { (result[item.date.slice(0, 7)] ||= []).push(item); return result; }, {});
  const expected = sumExpected(occurrences, today);
  const allPast = occurrences.length > 0 && occurrences.every((item) => item.date < today);
  return (
    <BottomSheet className="fixed-sheet anniversary-sheet" labelledBy="anniversary-sheet-title" onClose={onClose}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="anniversary-sheet-title">{title}</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="fixed-sheet-total">
            <span>{allPast ? '지난 기념일' : '예상 지출'} · {occurrences.length}개</span>
            {!allPast && <b>{formatCurrency(expected)}<small>원</small></b>}
          </div>
          <div className="period-tabs anniversary-views" role="tablist" aria-label="보기" ref={containerRef} onKeyDown={onRovingKeyDown}>
            <span className="tab-pill" ref={pillRef} aria-hidden="true" />
            {VIEWS.map((item) => (
              <button key={item.value} type="button" role="tab" aria-selected={view === item.value} tabIndex={rovingTabIndex(view === item.value)} className={view === item.value ? 'is-active' : ''} onClick={() => setView(item.value)}>{item.label}</button>
            ))}
          </div>
          <div className="month-sheet-body" key={view}>
            {view === 'calendar' && <AnniversaryCalendar initialMonth={month} anniversaries={anniversaries} holidays={holidays} today={today} />}
            {view === 'list' && Object.entries(groups).map(([month, rows]) => (
              <section className="fixed-sheet-group" key={month}>
                <h3><span>{Number(month.slice(5))}월 <small>{rows.length}개</small></span>{sumExpected(rows, today) > 0 && <b>{formatCurrency(sumExpected(rows, today))}원</b>}</h3>
                {rows.map((occurrence) => <AnniversaryRow key={occurrence.key} occurrence={occurrence} today={today} />)}
              </section>
            ))}
            {view === 'list' && !occurrences.length && <p className="dashboard-empty">다가오는 기념일이 없어요.</p>}
            <Link className="text-link anniversary-manage" to="/settings#anniversaries" onClick={() => close()}>기념일 관리 <Icon name="chevronRight" size={14} strokeWidth={2.2} /></Link>
          </div>
        </>
      )}
    </BottomSheet>
  );
};

export default AnniversarySheet;
