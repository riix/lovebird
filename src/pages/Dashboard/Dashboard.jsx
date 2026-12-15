import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import CategoryIcon from '../../components/expense/CategoryIcon.jsx';
import { formatCurrency } from '../../utils/currency.js';
import { getExpenseStats, getCategoryComparison } from '../../utils/expenseStats.js';
import { getCurrentMonth, formatMonth, formatShortMonth, getMonthOptions } from '../../utils/month.js';
import MonthNav from '../../components/common/MonthNav.jsx';
import DayOdometer from '../../components/common/DayOdometer.jsx';

const Donut = ({ mine, total, myName, partnerName }) => {
  const minePercent = total ? Math.round((mine / total) * 100) : 0;
  return (
    <div
      className="donut"
      style={{ '--mine-share': `${minePercent}%` }}
      aria-label={`${myName} ${minePercent}%, ${partnerName} ${100 - minePercent}%`}
    >
      <div className="donut-center"><b>{minePercent}<small>%</small></b><span>나의 비율</span></div>
    </div>
  );
};

const ODOMETER_DURATION = 2200;
const ODOMETER_STEP = 90;
const easeOutCubic = (t) => 1 - (1 - t) ** 3;

// One digit wheel. When its digit changes, the old digit slides up and out while the
// new one rises in from below, so the count always reads as going up.
const OdometerDigit = ({ digit }) => {
  const previous = useRef(digit);
  const [roll, setRoll] = useState(null);

  useEffect(() => {
    if (previous.current === digit) return;
    setRoll((current) => ({ from: previous.current, id: (current?.id || 0) + 1 }));
    previous.current = digit;
  }, [digit]);

  return (
    <span className="odometer-digit-window">
      {roll
        ? <span className="odometer-digit-roll" key={roll.id}><span>{roll.from}</span><span>{digit}</span></span>
        : <span className="odometer-digit-roll is-still"><span>{digit}</span></span>}
    </span>
  );
};

// Counts up from a single 0 to the total; digits and commas join on the left as it grows.
// The parent remounts it (key) on each new total, so a month change also starts from 0.
const Odometer = ({ value }) => {
  const reduceMotion = typeof window !== 'undefined'
    && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [current, setCurrent] = useState(reduceMotion ? value : 0);

  useEffect(() => {
    if (reduceMotion || !value) return undefined;
    const start = performance.now();
    const timer = window.setInterval(() => {
      const t = Math.min(1, (performance.now() - start) / ODOMETER_DURATION);
      // Log scale so each extra digit gets about the same screen time (0 → 9 → 99 → 999 …).
      setCurrent(t === 1 ? value : Math.floor((value + 1) ** easeOutCubic(t) - 1));
      if (t === 1) window.clearInterval(timer);
    }, ODOMETER_STEP);
    return () => window.clearInterval(timer);
  }, [value, reduceMotion]);

  const digits = String(current).split('').reverse();
  const cells = [];
  digits.forEach((digit, place) => {
    if (place > 0 && place % 3 === 0) cells.unshift(<span className="odometer-separator" key={`c${place}`}>,</span>);
    cells.unshift(<OdometerDigit digit={digit} key={`d${place}`} />);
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
  const stats = getExpenseStats(expenses, month);
  const comparison = getCategoryComparison(expenses, month);
  const categoryRows = categories
    .map((category) => ({ ...category, amount: stats.categories[category.id] || 0 }))
    .filter((category) => category.amount)
    .sort((a, b) => b.amount - a.amount);
  const maxCategory = Math.max(1, ...categoryRows.map((category) => category.amount));
  const meAmount = stats.people.me || 0;
  const partnerAmount = stats.people.partner || 0;
  const recent = [...stats.expenses]
    .sort((a, b) => `${b.date} ${b.createdAt || b.time}`.localeCompare(`${a.date} ${a.createdAt || a.time}`))
    .slice(0, 5);
  const months = getMonthOptions(expenses);
  const monthLabel = formatShortMonth(month);
  const lastDay = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();

  const myName = me?.nickname || '나';
  const partnerName = partner?.nickname || '상대방';

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard">
        <header className="page-header">
          <div>
            <div className="eyebrow"><span className="live-dot" /> {formatMonth(month)}의 가계부</div>
            <h1>{household?.name || '우리의 생활비'}</h1>
            <p>각자 기록한 지출을 한곳에서 살펴봐요.</p>
          </div>
          <MonthNav months={months} value={month} onChange={setMonth} />
        </header>

        <section className="total-section" aria-labelledby="total-title">
          <div className="total-topline">
            <span id="total-title">{monthLabel} 함께 쓴 돈</span>
            <span className="total-period">{month.slice(5)}.01 — {month.slice(5)}.{lastDay}</span>
          </div>
          <div className="total-amount">
            <Odometer key={`${month}-${stats.total}`} value={stats.total} />
            <span className="won-label">원</span>
          </div>
          <div className="total-foot">
            <span className="total-note"><span className="note-spark">↗</span> {partner ? `둘의 ${monthLabel} 지출을 모았어요` : '설정에서 상대방을 초대해 함께 기록해 보세요'}</span>
            <Link className="text-link" to="/expenses">지출 내역 보기 <Icon name="arrow" size={16} /></Link>
          </div>
          <div className="total-rule"><span style={{ width: `${Math.min(100, (stats.total / 350000) * 100)}%` }} /></div>
        </section>

        <section className="people-section" aria-label="개인별 지출">
          <div className="section-heading">
            <div><h2>각자의 지출</h2><p>{monthLabel}, 누가 얼마나 썼는지</p></div>
            <Link className="icon-button" to="/settings" aria-label="가계부 구성원 설정"><Icon name="dots" /></Link>
          </div>
          <div className="people-content">
            <div className="person-row">
              <span className="avatar avatar-me">{myName.slice(0, 1)}</span>
              <span className="person-meta"><b>{myName}</b><small>내가 기록했어요</small></span>
              <span className="person-amount">{formatCurrency(meAmount)}<small>원</small></span>
              <span className="share-pill share-mine">{stats.total ? Math.round((meAmount / stats.total) * 100) : 0}%</span>
            </div>
            <div className="person-row">
              <span className="avatar avatar-partner">{partner ? partnerName.slice(0, 1) : '?'}</span>
              <span className="person-meta">
                <b>{partnerName}</b>
                <small>{partner ? '상대방이 기록했어요' : '초대 대기 중'}</small>
              </span>
              <span className="person-amount">{formatCurrency(partnerAmount)}<small>원</small></span>
              <span className="share-pill share-partner">{stats.total ? Math.round((partnerAmount / stats.total) * 100) : 0}%</span>
            </div>
            <div className="share-visual">
              <Donut mine={meAmount} total={stats.total} myName={myName} partnerName={partnerName} />
              <div className="share-legend">
                <span><i className="legend-dot legend-mine" />{myName}의 지출 <b>{formatCurrency(meAmount)}원</b></span>
                <span><i className="legend-dot legend-partner" />{partnerName}의 지출 <b>{formatCurrency(partnerAmount)}원</b></span>
              </div>
            </div>
          </div>
        </section>

        <div className="lower-grid">
          <section className="recent-section">
            <div className="section-heading">
              <div><h2>최근 지출</h2><p>둘의 기록을 시간순으로 모았어요</p></div>
              <Link className="text-link" to="/expenses">전체 보기 <Icon name="arrow" size={16} /></Link>
            </div>
            <div className="expense-list">
              {recent.map((expense, index) => {
                const category = getCategory(expense.category);
                const isFirstOfDay = index === 0 || recent[index - 1].date !== expense.date;
                return (
                  <article className="expense-row" key={expense.id}>
                    <span className="recent-date">{isFirstOfDay && <DayOdometer date={expense.date} size="sm" />}</span>
                    <span className="category-mark" style={{ '--category-color': category.color }} title={category.label}><CategoryIcon name={category.icon} size={19} /></span>
                    <div className="expense-main"><b>{expense.merchant}</b><span>{expense.name} · {category.label} · {expense.time}</span></div>
                    <b className="expense-amount">−{formatCurrency(expense.amount)}<small>원</small></b>
                  </article>
                );
              })}
              {!recent.length && <p className="dashboard-empty">이 달에는 아직 기록된 지출이 없어요.</p>}
            </div>
          </section>

          <section className="category-section" id="category-statistics">
            <div className="section-heading">
              <div><h2>어디에 썼을까요</h2><p>카테고리별 지출 · {comparison.isCurrent ? `지난달 ${comparison.prevEndDay}일까지와 비교` : '지난달과 비교'}</p></div>
              <Link className="icon-button" to="/expenses" aria-label="지출 내역 보기"><Icon name="dots" /></Link>
            </div>
            <div className="category-list">
              {categoryRows.map((category) => (
                <div className="category-row" key={category.id}>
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
        <footer className="dashboard-footer"><span>기록은 각자, 마음은 함께.</span><span>잉꼬 · 우리만의 생활비 기록</span></footer>
      </div>
      <button className="add-expense" aria-label="지출 추가" onClick={onAddExpense}><Icon name="plus" size={22} /><span>지출 기록</span></button>
    </AppShell>
  );
};

export default Dashboard;
