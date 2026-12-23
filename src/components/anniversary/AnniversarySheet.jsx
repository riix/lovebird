import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import AnniversaryMark from './AnniversaryMark.jsx';
import { formatCurrency, formatWonApprox } from '../../utils/currency.js';
import { formatCount, formatDaysTogether, formatDday, formatLunarShort, getPreviousOccurrence } from '../../utils/anniversary.js';
import { formatDay } from '../../utils/month.js';

// 'D-12' 강조 표시: 가족 기념일은 보라, 매년 챙기는 날은 빨강.
export const Dday = ({ occurrence, today }) => (
  <em className={`anniversary-dday${occurrence.holiday ? ' is-holiday' : ''}`}>{formatDday(occurrence.date, today)}</em>
);

// 기념일 한 줄: 종류 표시, 이름, 'D-3 · 12. 20(일) · 음 11.3', 오른쪽 예상 금액.
// 연도를 적은 기념일은 그 아래에 '10주년 · 함께한 지 3,641일'.
// 연결한 지출이 있으면 아래에 '이번에 18만 원 썼어요 · 작년엔 32만 원'.
export const AnniversaryRow = ({ occurrence, today, spending = {} }) => {
  const spent = spending[`${occurrence.id}|${occurrence.date}`] || 0;
  const previous = getPreviousOccurrence(occurrence);
  const lastYear = previous ? spending[`${occurrence.id}|${previous.date}`] || 0 : 0;
  // 지난 기념일(오늘 이전)은 예상 금액 대신 실제로 쓴 돈만(없으면 금액 없이).
  const isPast = occurrence.date < today;
  const meta = [formatDay(occurrence.date)];
  if (occurrence.isLunar && !occurrence.holiday) meta.push(formatLunarShort(occurrence));
  const counts = [formatCount(occurrence), isPast ? null : formatDaysTogether(occurrence, today)].filter(Boolean);
  return (
    <article className={`anniversary-row${isPast ? ' is-past' : ''}`}>
      <AnniversaryMark kind={occurrence.kind} />
      <div className="anniversary-row-main">
        <b>{occurrence.name}</b>
        <span>{!isPast && <><Dday occurrence={occurrence} today={today} /> · </>}{meta.join(' · ')}</span>
        {counts.length > 0 && <span className="anniversary-counts">{counts.map((text, index) => <Fragment key={text}><span>{text}{index < counts.length - 1 && ' ·'}</span> </Fragment>)}</span>}
        {((spent > 0 && !isPast) || lastYear > 0) && (
          <span className="anniversary-spent">
            {spent > 0 && !isPast && <span>이번에 <em>{formatWonApprox(spent)}</em> 썼어요</span>}
            {spent > 0 && !isPast && lastYear > 0 && ' · '}
            {lastYear > 0 && <span>작년엔 {formatWonApprox(lastYear)}</span>}
          </span>
        )}
      </div>
      {isPast
        ? spent > 0 && <span className="anniversary-expected is-spent">썼어요<b>{formatCurrency(spent)}원</b></span>
        : occurrence.expectedAmount > 0 && <span className="anniversary-expected">예상<b>{formatCurrency(occurrence.expectedAmount)}원</b></span>}
    </article>
  );
};

// 예상 합계는 오늘 이후 기념일만, 지난 기념일은 연결한 지출 합계로 따로 세요.
export const sumExpected = (rows, today) => rows.reduce((total, row) => total + (row.date >= today ? row.expectedAmount || 0 : 0), 0);
export const sumSpent = (rows, today, spending = {}) => rows.reduce((total, row) => total + (row.date < today ? spending[`${row.id}|${row.date}`] || 0 : 0), 0);

// 기념일 시트(DESIGN.md 3.18): 달마다 묶어 머리에 개수·예상 합계, 맨 아래 '기념일 관리'(설정).
// 예상 금액은 쓴 돈이 아니라 합계에 넣지 않아요.
const AnniversarySheet = ({ title, occurrences, today, spending, onClose }) => {
  const groups = occurrences.reduce((result, item) => { (result[item.date.slice(0, 7)] ||= []).push(item); return result; }, {});
  const expected = sumExpected(occurrences, today);
  const spent = sumSpent(occurrences, today, spending);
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
            <span>{allPast ? '기념일에 쓴 돈' : '예상 지출'} · {occurrences.length}개</span>
            <b>{formatCurrency(allPast ? spent : expected)}<small>원</small></b>
          </div>
          <div className="month-sheet-body">
            {Object.entries(groups).map(([month, rows]) => (
              <section className="fixed-sheet-group" key={month}>
                <h3><span>{Number(month.slice(5))}월 <small>{rows.length}개</small></span>{sumExpected(rows, today) > 0 ? <b>{formatCurrency(sumExpected(rows, today))}원</b> : sumSpent(rows, today, spending) > 0 && <b>{formatCurrency(sumSpent(rows, today, spending))}원</b>}</h3>
                {rows.map((occurrence) => <AnniversaryRow key={occurrence.key} occurrence={occurrence} today={today} spending={spending} />)}
              </section>
            ))}
            {!occurrences.length && <p className="dashboard-empty">다가오는 기념일이 없어요.</p>}
            <Link className="text-link anniversary-manage" to="/settings#anniversaries" onClick={() => close()}>기념일 관리 <Icon name="chevronRight" size={14} strokeWidth={2.2} /></Link>
          </div>
        </>
      )}
    </BottomSheet>
  );
};

export default AnniversarySheet;
