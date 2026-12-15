import { useMemo, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import CategoryIcon from '../../components/expense/CategoryIcon.jsx';
import { formatCurrency } from '../../utils/currency.js';

const getCurrentMonth = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const Expenses = ({ expenses, household, me, partner, onAddExpense, onEditExpense, onDeleteExpense }) => {
  const defaultMonth = getCurrentMonth();
  const [month, setMonth] = useState(defaultMonth);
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
  const months = [...new Set([defaultMonth, ...expenses.map((expense) => expense.date.slice(0, 7))])].sort().reverse();
  const monthIndex = months.indexOf(month);
  const prevMonth = months[monthIndex + 1];
  const nextMonth = monthIndex > 0 ? months[monthIndex - 1] : undefined;
  const formatMonth = (value) => new Intl.DateTimeFormat('ko-KR', { year: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${value}-01T00:00:00Z`));
  const grouped = filtered.reduce((result, expense) => { (result[expense.date] ||= []).push(expense); return result; }, {});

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
          <div className="month-nav">
            <button type="button" className="month-step" onClick={() => setMonth(prevMonth)} disabled={!prevMonth} aria-label={prevMonth ? `이전 달 (${formatMonth(prevMonth)})` : '이전 달'}>
              <Icon name="chevronLeft" size={18} />
            </button>
            <label className="month-select">
              <span className="sr-only">조회 월</span>
              <select value={month} onChange={(event) => setMonth(event.target.value)} aria-label="조회 월 선택">
                {months.map((value) => (
                  <option key={value} value={value}>{formatMonth(value)}</option>
                ))}
              </select>
            </label>
            <button type="button" className="month-step" onClick={() => setMonth(nextMonth)} disabled={!nextMonth} aria-label={nextMonth ? `다음 달 (${formatMonth(nextMonth)})` : '다음 달'}>
              <Icon name="chevronRight" size={18} />
            </button>
          </div>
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

        <section className="expense-history" aria-label="날짜별 지출 목록">
          {Object.entries(grouped).length ? Object.entries(grouped).map(([date, rows]) => (
            <div className="history-day" key={date}>
              <div className="history-date">
                <b>{date.slice(5).replace('-', '.')}</b>
                <span>{new Intl.DateTimeFormat('ko-KR', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${date}T00:00:00Z`))}</span>
                <small>{formatCurrency(rows.reduce((sum, item) => sum + item.amount, 0))}원</small>
              </div>
              <div className="history-rows">
                {rows.map((expense) => {
                  const item = getCategory(expense.category);
                  return (
                    <article className="history-row" key={expense.id}>
                      <span className="category-mark" style={{ '--category-color': item.color }} title={item.label}><CategoryIcon name={item.icon} size={19} /></span>
                      <div className="expense-main">
                        <b>{expense.merchant || item.label}</b>
                        <span>{expense.time} · {expense.name} · {item.label}</span>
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
          )) : (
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
