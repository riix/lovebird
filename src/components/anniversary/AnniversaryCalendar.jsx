import { useMemo, useState } from 'react';
import MonthCalendar from '../common/MonthCalendar.jsx';
import MonthNav from '../common/MonthNav.jsx';
import { formatCurrency } from '../../utils/currency.js';
import { getMonthOccurrences, groupByDate } from '../../utils/anniversary.js';
import { formatDay, getCurrentMonth, shiftMonth } from '../../utils/month.js';
import { AnniversaryRow, sumExpected } from './AnniversarySheet.jsx';

const MONTHS_AHEAD = 12;

// 기념일 시트의 '달력으로 보기'(DESIGN.md 3.18): 대시보드 달력과 같은 한 달 칸을 '< 12월 >'이나 좌우로 넘겨 봐요.
// 날짜 아래엔 예상 금액, 달력 아래엔 그 달 기념일. 기념일이 있는 날을 누르면 그날 것만, 다시 누르면 그 달 전체.
// 갈 수 있는 달은 이번 달(지난 달 시트면 그 달)부터 1년 뒤까지.
const AnniversaryCalendar = ({ initialMonth, anniversaries, holidays, today }) => {
  const [month, setMonth] = useState(initialMonth);
  const [selectedDate, setSelectedDate] = useState(null);
  const months = useMemo(() => {
    const current = getCurrentMonth();
    const first = initialMonth < current ? initialMonth : current;
    const result = [];
    for (let value = shiftMonth(current, MONTHS_AHEAD); value >= first; value = shiftMonth(value, -1)) result.push(value);
    return result;
  }, [initialMonth]);
  const occurrences = useMemo(() => getMonthOccurrences(anniversaries, month, { holidays }), [anniversaries, month, holidays]);
  const dayAnniversaries = useMemo(() => groupByDate(occurrences), [occurrences]);
  const expectedTotals = useMemo(() => occurrences.reduce((result, item) => {
    const amount = sumExpected([item], today);
    if (amount) result[item.date] = (result[item.date] || 0) + amount;
    return result;
  }, {}), [occurrences, today]);
  const changeMonth = (value) => { setMonth(value); setSelectedDate(null); };

  const rows = selectedDate ? occurrences.filter((item) => item.date === selectedDate) : occurrences;
  const expected = sumExpected(rows, today);
  return (
    <div className="anniversary-calendar">
      <MonthNav months={months} value={month} onChange={changeMonth} />
      <MonthCalendar alwaysExpanded anniversaryOnly month={month} months={months} onMonthChange={changeMonth} dayTotals={{}} plannedTotals={expectedTotals} dayAnniversaries={dayAnniversaries} selectedDate={selectedDate} onSelect={setSelectedDate} />
      {rows.length > 0 ? (
        <section className="fixed-sheet-group">
          <h3><span>{selectedDate ? formatDay(selectedDate) : `${Number(month.slice(5))}월`} <small>{rows.length}개</small></span>{expected > 0 && <b>{formatCurrency(expected)}원</b>}</h3>
          {rows.map((occurrence) => <AnniversaryRow key={occurrence.key} occurrence={occurrence} today={today} />)}
        </section>
      ) : <p className="dashboard-empty">이 달에는 기념일이 없어요.</p>}
    </div>
  );
};

export default AnniversaryCalendar;
