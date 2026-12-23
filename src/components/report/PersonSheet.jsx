import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BottomSheet from '../common/BottomSheet.jsx';
import Icon from '../layout/Icon.jsx';
import ExpenseDayList from '../expense/ExpenseDayList.jsx';
import FixedExpenseSheet from '../expense/FixedExpenseSheet.jsx';
import { categories } from '../../constants/categories.js';
import { formatCurrency, formatWon } from '../../utils/currency.js';
import { byNewest, getDayTotals, groupExpensesByDate } from '../../utils/expenseStats.js';
import { signOf } from '../../utils/report.js';

const LIST_LIMIT = 5;

// 한 사람의 한 달 시트(DESIGN.md 3.26): 대시보드 각자 칸을 누르면 열려요. 지출은 보기만 하고, 내 시트에서만 내 지출 예산을 바꿔요.
// 위: 쓴 돈·한 달 지출 예산·예산에서 남은 돈. 스크롤 영역: 남은 고정 지출(누르면 그 사람 것만 시트) → 날짜별 지출(최근 5건 + 더 보기) → 카테고리별 → '지출 내역에서 보기'.
// person: getBudgetPeople의 한 사람({ id, name, tone, budget, spent, fixed, left }). onEditBudget: 이번 달에만 넘겨요.
const PersonSheet = ({ person, month, expenses, plannedExpenses = [], onEditBudget, onClose }) => {
  const navigate = useNavigate();
  const [fixedOpen, setFixedOpen] = useState(false);
  const isMine = (expense) => expense.userId === person.id && expense.date.startsWith(month);
  const rows = useMemo(() => expenses.filter(isMine).sort(byNewest), [expenses, person.id, month]); // eslint-disable-line react-hooks/exhaustive-deps
  // 목록이 길어도 카테고리별이 금방 보이게 최근 5건만 먼저(날짜 머리말 합계는 그날 전체)
  const [showAll, setShowAll] = useState(false);
  const shownRows = showAll ? rows : rows.slice(0, LIST_LIMIT);
  const { dayTotals } = useMemo(() => getDayTotals(rows), [rows]);
  const upcoming = useMemo(() => plannedExpenses.filter(isMine), [plannedExpenses, person.id, month]); // eslint-disable-line react-hooks/exhaustive-deps
  const categoryRows = categories
    .map((category) => ({ ...category, amount: rows.reduce((sum, row) => sum + (row.category === category.id ? row.amount : 0), 0) }))
    .filter((category) => category.amount)
    .sort((a, b) => b.amount - a.amount);
  const monthName = `${Number(month.slice(5))}월`;
  const hasLeft = person.left !== null;
  const canEditBudget = person.tone === 'me' && Boolean(onEditBudget); // 각자 자기 예산만 고쳐요

  return (
    <>
      <BottomSheet className="person-sheet" labelledBy="person-sheet-title" onClose={onClose}>
        {(close) => (
          <>
            <div className="sheet-heading">
              <h2 id="person-sheet-title" className={`is-${person.tone}`}><i aria-hidden="true" />{person.name} · {monthName}</h2>
              <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
            </div>
            <div className="fixed-sheet-total person-sheet-total">
              <span>쓴 돈 · {rows.length}건</span>
              <b>{formatCurrency(person.spent)}<small>원</small></b>
              <span className="person-budget-label">
                한 달 지출 예산
                {canEditBudget && <button type="button" className="text-link pill-link" onClick={onEditBudget} aria-haspopup="dialog" aria-label={person.budget ? '내 지출 예산 바꾸기' : '내 지출 예산 정하기'}>{person.budget ? '바꾸기' : '정하기'}</button>}
              </span>
              <span className={`person-budget${person.budget ? '' : ' is-empty'}`}>{person.budget ? formatWon(person.budget) : onEditBudget ? '아직 안 정했어요' : '없음'}</span>
              {hasLeft && <span>{person.left < 0 ? '예산을 넘은 돈' : '예산에서 남은 돈'}</span>}
              {hasLeft && <strong className={person.left < 0 ? 'is-over' : ''}>{signOf(person.left)}{formatWon(Math.abs(person.left))}</strong>}
            </div>
            <div className="month-sheet-body">
              {upcoming.length > 0 && (
                <button type="button" className="person-fixed" onClick={() => setFixedOpen(true)} aria-haspopup="dialog">
                  <span>남은 고정 지출 <small>{upcoming.length}건</small></span>
                  <b>{formatWon(person.fixed)}</b>
                  <Icon name="chevronRight" size={16} strokeWidth={2.2} />
                </button>
              )}
              <section className="fixed-sheet-group category-sheet-list">
                <h3><span>지출 목록 <small>{rows.length}건</small></span></h3>
                {rows.length
                  ? <ExpenseDayList days={Object.entries(groupExpensesByDate(shownRows))} dayTotals={dayTotals} />
                  : <p className="dashboard-empty">{monthName}에는 적은 지출이 없어요.</p>}
                {rows.length > shownRows.length && (
                  <button type="button" className="text-link person-more" onClick={() => setShowAll(true)}>{rows.length - shownRows.length}건 더 보기<Icon name="chevronDown" size={16} strokeWidth={2.2} /></button>
                )}
              </section>
              {categoryRows.length > 0 && (
                <section className="fixed-sheet-group">
                  <h3><span>카테고리별</span></h3>
                  <ul className="person-categories">
                    {categoryRows.map((category) => (
                      <li key={category.id}>
                        <div className="category-label"><span className="category-bullet" style={{ backgroundColor: category.color }} />{category.label}<b>{formatWon(category.amount)}</b></div>
                        <div className="category-track" aria-hidden="true"><span style={{ width: `${Math.max(2, (category.amount / categoryRows[0].amount) * 100)}%`, backgroundColor: category.color }} /></div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <button type="button" className="text-link category-sheet-more" onClick={() => close(() => navigate(`/expenses?person=${person.tone}&month=${month}`))}>
                지출 내역에서 보기<Icon name="chevronRight" size={14} strokeWidth={2.2} />
              </button>
            </div>
          </>
        )}
      </BottomSheet>
      {fixedOpen && <FixedExpenseSheet month={month} title={`${person.name} · ${monthName} 남은 고정 지출`} done={[]} upcoming={upcoming} onClose={() => setFixedOpen(false)} />}
    </>
  );
};

export default PersonSheet;
