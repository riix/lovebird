import { useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import CategoryIcon from '../../components/expense/CategoryIcon.jsx';
import { formatCurrency } from '../../utils/currency.js';
import { getExpenseStats, getCategoryComparison } from '../../utils/expenseStats.js';
import { getCurrentMonth, formatShortMonth, getMonthOptions } from '../../utils/month.js';
import MonthNav from '../../components/common/MonthNav.jsx';
import DayOdometer from '../../components/common/DayOdometer.jsx';
import MonthCalendar from '../../components/common/MonthCalendar.jsx';
import useInView from '../../hooks/useInView.js';

// Two SVG arcs on a track: mine (green) from 9 o'clock clockwise, then partner (pink).
// pathLength=100 lets the dash lengths be plain percentages. The partner dash starts
// where mine ends and runs to the end of the path (a dash never wraps past it).
const DONUT_FULL_TURN = 2.4; // seconds for a full circle; each arc takes its share of it

const Donut = ({ mine, total, myName, partnerName }) => {
  const minePercent = total ? Math.round((mine / total) * 100) : 0;
  const partnerPercent = 100 - minePercent;
  return (
    <div className="donut" role="img" aria-label={`${myName} ${minePercent}%, ${partnerName} ${partnerPercent}%`}>
      <svg
        className="donut-ring"
        viewBox="0 0 120 120"
        aria-hidden="true"
        style={{
          '--mine-duration': `${(minePercent / 100) * DONUT_FULL_TURN}s`,
          '--partner-duration': `${(partnerPercent / 100) * DONUT_FULL_TURN}s`,
        }}
      >
        <circle className="donut-track" cx="60" cy="60" r="52.5" pathLength="100" />
        <circle className="donut-mine" cx="60" cy="60" r="52.5" pathLength="100" style={{ strokeDasharray: `${minePercent} 100` }} />
        <circle className="donut-partner" cx="60" cy="60" r="52.5" pathLength="100" style={{ strokeDasharray: '100 100', strokeDashoffset: -minePercent }} />
      </svg>
      <div className="donut-center"><b>{minePercent}<small>%</small></b><span>나의 비율</span></div>
    </div>
  );
};

const ODOMETER_STAGGER = 0.14; // seconds between columns, starting from the ones place

// Each column is its own wheel: columns switch on one at a time from the ones place
// leftward, and each rolls up from 9 through 0 to its own digit (0: 9→0, 4: 9→0→…→4). They overlap rather than wait.
// The parent remounts it (key) on each new total, so a month change replays it.
const Odometer = ({ value }) => {
  const digits = String(Math.max(0, Math.round(value))).split('').reverse(); // ones first
  const cells = [];
  digits.forEach((digit, place) => {
    const delay = `${place * ODOMETER_STAGGER}s`;
    if (place > 0 && place % 3 === 0) {
      cells.unshift(<span className="odometer-separator" key={`c${place}`} style={{ animationDelay: delay }}>,</span>);
    }
    cells.unshift(
      <span className="odometer-digit-window" key={`d${place}`} style={{ animationDelay: delay }}>
        <span
          className="odometer-digit-strip"
          style={{ transform: `translateY(-${(Number(digit) + 1) * 1.1}em)`, animationDelay: delay }}
        >
          {'90123456789'.split('').map((label, index) => <span key={index}>{label}</span>)}
        </span>
      </span>,
    );
  });

  return (
    <span className="odometer">
      <span className="sr-only">{formatCurrency(value)}</span>
      <span className="odometer-visual" aria-hidden="true">{cells}</span>
    </span>
  );
};

const CategoryTrend = ({ result }) => {
  if (result.status === 'no-history') return <p className="category-trend">아직 지난 달 내용이 없어요</p>;
  if (result.status === 'new') return <p className="category-trend">지난달엔 없던 지출이에요</p>;
  if (result.status === 'same') return <p className="category-trend">지난달과 비슷해요</p>;
  const isUp = result.status === 'up';
  return (
    <p className={`category-trend ${isUp ? 'is-up' : 'is-down'}`}>
      <Icon name={isUp ? 'trendUp' : 'trendDown'} size={14} strokeWidth={2} />
      {result.percent}% {isUp ? '늘었어요' : '줄었어요'}
    </p>
  );
};

const Dashboard = ({ expenses, household, me, partner, onAddExpense }) => {
  const [month, setMonth] = useState(getCurrentMonth);
  const [selectedDate, setSelectedDate] = useState(null);
  const changeMonth = (value) => { setMonth(value); setSelectedDate(null); };
  const stats = getExpenseStats(expenses, month);
  const comparison = getCategoryComparison(expenses, month);
  const categoryRows = categories
    .map((category) => ({ ...category, amount: stats.categories[category.id] || 0 }))
    .filter((category) => category.amount)
    .sort((a, b) => b.amount - a.amount);
  const maxCategory = Math.max(1, ...categoryRows.map((category) => category.amount));
  const meAmount = stats.people.me || 0;
  const partnerAmount = stats.people.partner || 0;
  const sorted = [...stats.expenses]
    .sort((a, b) => `${b.date} ${b.createdAt || b.time}`.localeCompare(`${a.date} ${a.createdAt || a.time}`));
  const dayTotals = sorted.reduce((result, expense) => ({ ...result, [expense.date]: (result[expense.date] || 0) + expense.amount }), {});
  // 그날 가장 큰 지출 (같으면 먼저 기록한 것)
  const dayTops = sorted.reduce((result, expense) => (
    !result[expense.date] || expense.amount >= result[expense.date].amount ? { ...result, [expense.date]: expense } : result
  ), {});
  // 날짜를 고르면 그날 지출 전부, 아니면 최근 5건. 날짜별로 묶고 합계는 그날 전체 지출이에요.
  const listed = selectedDate ? sorted.filter((expense) => expense.date === selectedDate) : sorted.slice(0, 5);
  const listedDays = listed.reduce((result, expense) => { (result[expense.date] ||= []).push(expense); return result; }, {});
  const selectedLabel = selectedDate ? `${Number(selectedDate.slice(5, 7))}월 ${Number(selectedDate.slice(8))}일` : '';
  const formatWeekday = (date) => new Intl.DateTimeFormat('ko-KR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`));
  const months = getMonthOptions(expenses);
  const monthLabel = formatShortMonth(month);

  const [totalRef, totalInView] = useInView();
  const [peopleRef, peopleInView] = useInView();
  const minePercent = stats.total ? Math.round((meAmount / stats.total) * 100) : 0;
  const [categoryRef, categoryInView] = useInView();
  const revealClass = (inView) => `chart-reveal${inView ? ' is-inview' : ''}`;

  const myName = me?.nickname || '나';
  const partnerName = partner?.nickname || '상대방';

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard">
        <header className="page-header">
          <h1>{household?.name || '우리의 생활비'}</h1>
          <MonthNav months={months} value={month} onChange={changeMonth} />
        </header>

        <section ref={totalRef} className={`total-section ${revealClass(totalInView)}`} aria-labelledby="total-title">
          <div className="total-topline">
            <span id="total-title">{monthLabel} 함께 쓴 돈</span>
          </div>
          <div className="total-amount">
            <Odometer key={`${month}-${stats.total}`} value={stats.total} />
            <span className="won-label">원</span>
          </div>
          <div className="total-split">
            <div className="total-person is-mine">
              <span className="total-person-name"><i />{myName}</span>
              <span className="total-person-amount"><Odometer key={`${month}-me-${meAmount}`} value={meAmount} /><small>원</small></span>
            </div>
            {partner ? (
              <div className="total-person is-partner">
                <span className="total-person-name"><i />{partnerName}</span>
                <span className="total-person-amount"><Odometer key={`${month}-partner-${partnerAmount}`} value={partnerAmount} /><small>원</small></span>
              </div>
            ) : (
              <Link className="total-person is-invite" to="/settings">
                <span className="total-person-name"><i />상대방</span>
                <span className="total-invite">초대하기 <Icon name="arrow" size={14} /></span>
              </Link>
            )}
          </div>
          <div className="total-rule" role="img" aria-label={`${myName} ${minePercent}%, ${partnerName} ${stats.total ? 100 - minePercent : 0}%`}>
            <span style={{ width: stats.total ? `${minePercent}%` : 0 }} />
          </div>
        </section>

        <section className="calendar-section" aria-label={`${monthLabel} 달력`}>
          <MonthCalendar month={month} dayTotals={dayTotals} dayTops={dayTops} selectedDate={selectedDate} onSelect={setSelectedDate} myName={myName} partnerName={partnerName} />
        </section>

        <section className="recent-section">
          <div className="section-heading">
            <h2>{selectedDate ? `${selectedLabel} 지출` : '최근 지출'}</h2>
            {selectedDate
              ? <button type="button" className="text-link" onClick={() => setSelectedDate(null)}>최근 지출 보기</button>
              : <Link className="text-link" to="/expenses">전체 보기 <Icon name="arrow" size={16} /></Link>}
          </div>
          <div className="recent-days">
            {Object.entries(listedDays).map(([date, rows]) => (
              <div className="history-day" key={date}>
                <div className="history-date">
                  <DayOdometer date={date} />
                  <span>{formatWeekday(date)}</span>
                  <small>{formatCurrency(dayTotals[date])}원</small>
                </div>
                <div className="history-rows">
                  {rows.map((expense) => {
                    const category = getCategory(expense.category);
                    return (
                      <article className={`history-row${expense.person === 'partner' ? ' is-partner' : ''}`} key={expense.id}>
                        <span className="category-mark" style={{ '--category-color': category.color }} title={category.label}><CategoryIcon name={category.icon} size={19} /></span>
                        <div className="expense-main"><b>{expense.merchant}</b><span>{expense.name} · {category.label} · {expense.time}</span></div>
                        <b className="expense-amount">−{formatCurrency(expense.amount)}<small>원</small></b>
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
            {!listed.length && <p className="dashboard-empty">{selectedDate ? `${selectedLabel}에는 지출이 없어요.` : '이 달에는 아직 기록된 지출이 없어요.'}</p>}
          </div>
        </section>

        <section ref={peopleRef} className={`people-section ${revealClass(peopleInView)}`} aria-label="개인별 지출">
          <div className="section-heading"><h2>각자의 지출</h2></div>
          <div className="people-content">
            <div className="share-visual">
              <Donut mine={meAmount} total={stats.total} myName={myName} partnerName={partnerName} />
              <div className="share-legend">
                <span><i className="legend-dot legend-mine" />{myName} <b>{formatCurrency(meAmount)}원 · {minePercent}%</b></span>
                <span><i className="legend-dot legend-partner" />{partnerName} <b>{formatCurrency(partnerAmount)}원 · {stats.total ? 100 - minePercent : 0}%</b></span>
              </div>
            </div>
          </div>
        </section>

        <div className="lower-grid">
          <section ref={categoryRef} className={`category-section ${revealClass(categoryInView)}`} id="category-statistics">
            <div className="section-heading">
              <h2>어디에 썼을까요</h2>
              <span className="section-note">{comparison.isCurrent ? `지난달 ${comparison.prevEndDay}일까지와 비교` : '지난달과 비교'}</span>
            </div>
            <div className="category-list">
              {categoryRows.map((category, index) => (
                <div className="category-row" key={category.id} style={{ '--reveal-order': index }}>
                  <div className="category-main">
                    <div className="category-label"><span className="category-bullet" style={{ backgroundColor: category.color }} />{category.label}<b>{formatCurrency(category.amount)}원</b></div>
                    <div className="category-track"><span style={{ width: `${Math.max(8, (category.amount / maxCategory) * 100)}%`, backgroundColor: category.color }} /></div>
                  </div>
                  <CategoryTrend result={comparison.compare(category.id)} />
                </div>
              ))}
              {!categoryRows.length && <p className="dashboard-empty">카테고리별 지출이 표시됩니다.</p>}
            </div>
          </section>
        </div>
      </div>
      <button className="add-expense" aria-label="지출 추가" onClick={onAddExpense}><Icon name="plus" size={22} /><span>지출 기록</span></button>
    </AppShell>
  );
};

export default Dashboard;
