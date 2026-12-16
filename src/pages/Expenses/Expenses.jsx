import { Fragment, useMemo, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import CategoryIcon from '../../components/expense/CategoryIcon.jsx';
import { formatCurrency } from '../../utils/currency.js';
import { getCurrentMonth, getMonthOptions } from '../../utils/month.js';
import MonthNav from '../../components/common/MonthNav.jsx';
import DayOdometer from '../../components/common/DayOdometer.jsx';
import useRevealOnScroll from '../../hooks/useRevealOnScroll.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const toUtc = (date) => Date.parse(`${date}T00:00:00Z`);
const formatMonthDay = (time) => {
  const day = new Date(time);
  return `${day.getUTCMonth() + 1}/${day.getUTCDate()}`;
};

// Label for the empty days between a newer and an older date group, or null when the days are consecutive.
const getGapLabel = (newerDate, olderDate) => {
  const first = toUtc(olderDate) + DAY_MS;
  const last = toUtc(newerDate) - DAY_MS;
  if (first > last) return null;
  const range = first === last ? formatMonthDay(first) : `${formatMonthDay(first)} ~ ${formatMonthDay(last)}`;
  return `${range} 지출 내역 없음`;
};

const Expenses = ({ expenses, household, me, partner, onAddExpense, onEditExpense, onDeleteExpense }) => {
  const [month, setMonth] = useState(getCurrentMonth);
  const [category, setCategory] = useState('all');
  const [person, setPerson] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => [...expenses]
    .filter((expense) => expense.date.startsWith(month))
    .filter((expense) => category === 'all' || expense.category === category)
    .filter((expense) => person === 'all' || expense.person === person)
    .sort((a, b) => `${b.date} ${b.createdAt || b.time}`.localeCompare(`${a.date} ${a.createdAt || a.time}`)), [expenses, category, person, month]);

  const total = filtered.reduce((sum, expense) => sum + expense.amount, 0);
  const months = getMonthOptions(expenses);
  const grouped = filtered.reduce((result, expense) => { (result[expense.date] ||= []).push(expense); return result; }, {});

  const historyRef = useRevealOnScroll([filtered]);

  const myName = me?.nickname || '나';
  const partnerName = partner?.nickname || '상대방';

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await onDeleteExpense(deleteTarget.id);
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page">
        <header className="page-header">
          <div>
            <div className="eyebrow"><span className="live-dot" /> 함께 보는 기록</div>
            <h1>지출 내역</h1>
            <p>각자 쓴 돈을 날짜별로 확인해요.</p>
          </div>
          <MonthNav months={months} value={month} onChange={setMonth} />
        </header>

        <div className="expense-summary">
          <div><span>필터 결과</span><b>{filtered.length}<small>건</small></b></div>
          <div><span>지출 합계</span><b>{formatCurrency(total)}<small>원</small></b></div>
          <button className="button-primary compact-button" onClick={onAddExpense}><Icon name="plus" size={17} /> 지출 기록</button>
        </div>

        <section className="filter-panel" aria-label="지출 필터">
          <label>
            <span>카테고리</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              <option value="all">전체 카테고리</option>
              {categories.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label>
            <span>기록한 사람</span>
            <select value={person} onChange={(event) => setPerson(event.target.value)}>
              <option value="all">모두</option>
              <option value="me">{myName}</option>
              <option value="partner">{partnerName}</option>
            </select>
          </label>
          <button className="filter-reset" onClick={() => { setCategory('all'); setPerson('all'); }}>초기화</button>
        </section>

        <section ref={historyRef} className="expense-history" aria-label="날짜별 지출 목록">
          {Object.entries(grouped).length ? Object.entries(grouped).map(([date, rows], index, days) => {
            const gapLabel = index > 0 ? getGapLabel(days[index - 1][0], date) : null;
            return (
            <Fragment key={date}>
            {gapLabel && <div className="history-gap" role="separator" data-reveal><b aria-hidden="true">...</b><span>{gapLabel}</span></div>}
            <div className="history-day">
              <div className="history-date" data-reveal>
                <DayOdometer date={date} />
                <small>{formatCurrency(rows.reduce((sum, item) => sum + item.amount, 0))}원</small>
              </div>
              <div className="history-rows">
                {rows.map((expense) => {
                  const item = getCategory(expense.category);
                  return (
                    <article className={`history-row${expense.person === 'partner' ? ' is-partner' : ''}`} key={expense.id} data-reveal>
                      <span className="category-mark" style={{ '--category-color': item.color }} title={item.label}><CategoryIcon name={item.icon} size={19} /></span>
                      <div className="expense-main">
                        <b>{expense.merchant || item.label}</b>
                        <span>{expense.name} · {item.label} · {expense.time}</span>
                      </div>
                      <b className="expense-amount">−{formatCurrency(expense.amount)}<small>원</small></b>
                      {expense.person === 'me'
                        ? (
                          <div className="row-actions">
                            <button onClick={() => onEditExpense(expense)} aria-label={`${expense.merchant} 수정`}>수정</button>
                            <button onClick={() => setDeleteTarget(expense)} aria-label={`${expense.merchant} 삭제`}>삭제</button>
                          </div>
                        )
                        : <span className="readonly-label">상대방 기록</span>}
                    </article>
                  );
                })}
              </div>
            </div>
            </Fragment>
            );
          }) : (
            <div className="empty-state">
              <span className="empty-mark">○</span>
              <h2>조건에 맞는 지출이 없어요</h2>
              <p>카테고리나 기록한 사람을 바꿔서 다시 살펴보세요.</p>
              <button className="button-secondary" onClick={() => { setCategory('all'); setPerson('all'); }}>필터 초기화</button>
            </div>
          )}
        </section>

        <footer className="dashboard-footer">
          <span>본인 지출은 수정·삭제할 수 있어요.</span>
          <span>상대방 기록은 함께 확인만 가능해요.</span>
        </footer>
      </div>
      <button className="add-expense" aria-label="지출 추가" onClick={onAddExpense}><Icon name="plus" size={22} /><span>지출 기록</span></button>
      {deleteTarget && (
        <ConfirmDialog
          title="이 지출을 삭제할까요?"
          message="삭제한 기록은 복구할 수 없습니다."
          onCancel={() => { if (!deleting) setDeleteTarget(null); }}
          onConfirm={handleConfirmDelete}
        />
      )}
    </AppShell>
  );
};

export default Expenses;
