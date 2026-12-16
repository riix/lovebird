import { useMemo, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { categories } from '../../constants/categories.js';
import ExpenseDayList from '../../components/expense/ExpenseDayList.jsx';
import { formatCurrency } from '../../utils/currency.js';
import { getCurrentMonth, getMonthOptions } from '../../utils/month.js';
import MonthNav from '../../components/common/MonthNav.jsx';
import useRevealOnScroll from '../../hooks/useRevealOnScroll.js';

const Expenses = ({ expenses, household, me, partner, onAddExpense, onEditExpense, onDeleteExpense }) => {
  const [month, setMonth] = useState(getCurrentMonth);
  const [category, setCategory] = useState('all');
  const [person, setPerson] = useState('all');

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
          {Object.keys(grouped).length ? (
            <ExpenseDayList days={Object.entries(grouped)} showGaps onEditExpense={onEditExpense} onDeleteExpense={onDeleteExpense} />
          ) : (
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
    </AppShell>
  );
};

export default Expenses;
