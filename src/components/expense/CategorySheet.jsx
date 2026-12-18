import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import CategoryTrend from './CategoryTrend.jsx';
import ExpenseDayList from './ExpenseDayList.jsx';
import { getCategory } from '../../constants/categories.js';
import { formatCurrency, formatWonApprox } from '../../utils/currency.js';
import { getCategoryComparison, getCategoryDetail } from '../../utils/expenseStats.js';
import { formatShortMonth } from '../../utils/month.js';
import SortTabs from '../common/SortTabs.jsx';
import useSlidingPill from '../../hooks/useSlidingPill.js';

const SPANS = [1, 3, 6];
const LIST_SORTS = [{ value: 'latest', label: '최신순' }, { value: 'amount', label: '고액순' }];
const GROUP_SORTS = [{ value: 'amount', label: '금액순' }, { value: 'count', label: '건수순' }];
const GROUP_LIMIT = 5;
const monthNumber = (value) => `${Number(value.slice(5))}월`;

// 카테고리 상세 시트(DESIGN.md 3.16): '어디에 썼을까요'에서 카테고리 줄을 누르면 열려요.
// 위: 이름·기간(그 달/3개월/6개월)·합계. 스크롤 영역: 최근 6달 막대, 자주 쓴 곳(메모별 묶음), 날짜별 목록(읽기 전용).
// 맨 아래 '지출 내역에서 보기'는 이 카테고리를 고른 채로 지출 내역을 열어요.
const CategorySheet = ({ categoryId, month, expenses, onClose }) => {
  const navigate = useNavigate();
  const [span, setSpan] = useState(1);
  // 기간 탭: 흰 선택 배경이 다른 기간으로 스프링처럼 미끄러져 가요(DESIGN.md 3.16).
  const { containerRef: periodRef, pillRef: periodPillRef } = useSlidingPill({ target: '.is-active', deps: [span] });
  const [listSort, setListSort] = useState('latest');
  const [groupSort, setGroupSort] = useState('amount');
  const category = getCategory(categoryId);
  const detail = getCategoryDetail(expenses, categoryId, month, span, category.label);
  const trend = getCategoryComparison(expenses, month).compare(categoryId);
  const maxBar = Math.max(1, ...detail.bars.map((bar) => bar.amount));
  // 자주 쓴 곳: 금액순(기본) 또는 건수순(같으면 금액 큰 쪽). 막대는 고른 기준의 크기.
  const groups = groupSort === 'count'
    ? [...detail.groups].sort((a, b) => b.count - a.count || b.amount - a.amount)
    : detail.groups;
  const groupValue = (group) => (groupSort === 'count' ? group.count : group.amount);
  const maxGroup = Math.max(1, ...groups.map(groupValue));
  // 지출 목록: 최신순은 날짜 묶음, 고액순은 묶음 없이 금액 큰 순(줄 안에 날짜).
  const days = listSort === 'amount'
    ? [['', [...detail.rows].sort((a, b) => b.amount - a.amount)]]
    : Object.entries(detail.rows.reduce((result, expense) => { (result[expense.date] ||= []).push(expense); return result; }, {}));
  const periodLabel = span === 1 ? formatShortMonth(month) : `${monthNumber(detail.from)} ~ ${monthNumber(month)}`;

  return (
    <BottomSheet className="category-sheet" labelledBy="category-sheet-title" onClose={onClose}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="category-sheet-title">
              <span className="category-mark" style={{ '--category-color': category.color }}><CategoryIcon name={category.icon} size={17} /></span>
              {category.label}
            </h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="period-tabs" role="tablist" aria-label="기간" ref={periodRef}>
            <span className="tab-pill" ref={periodPillRef} aria-hidden="true" />
            {SPANS.map((value) => (
              <button key={value} type="button" role="tab" aria-selected={span === value} className={span === value ? 'is-active' : ''} onClick={() => setSpan(value)}>
                {value === 1 ? formatShortMonth(month) : `${value}개월`}
              </button>
            ))}
          </div>
          <div className="fixed-sheet-total category-sheet-total">
            <div>
              <span>{periodLabel} · {detail.count}건</span>
              {span === 1
                ? <CategoryTrend result={trend} />
                : <p className="category-trend">한 달 평균 {formatWonApprox(detail.total / span)}</p>}
            </div>
            <b>{formatCurrency(detail.total)}<small>원</small></b>
          </div>
          <div className="month-sheet-body">
            <section className="category-bars" aria-label="최근 6개월">
              {detail.bars.map((bar) => (
                <div key={bar.month} className={`category-bar${bar.inPeriod ? ' is-in' : ''}${bar.month === month ? ' is-current' : ''}`}>
                  <small>{bar.amount ? formatWonApprox(bar.amount).replace(' 원', '').replace('원', '') : ''}</small>
                  <span className="category-bar-track"><i style={{ height: `${bar.amount ? Math.max(4, (bar.amount / maxBar) * 100) : 0}%`, backgroundColor: category.color }} /></span>
                  <em>{monthNumber(bar.month)}</em>
                </div>
              ))}
            </section>

            <section className="fixed-sheet-group category-sheet-list">
              <h3><span>지출 목록 <small>{detail.count}건</small></span>{detail.count > 1 && <SortTabs options={LIST_SORTS} value={listSort} onChange={setListSort} label="지출 목록 정렬" />}</h3>
              {detail.count
                ? <ExpenseDayList days={days} flat={listSort === 'amount'} />
                : <p className="dashboard-empty">{periodLabel}에는 {category.label} 지출이 없어요.</p>}
            </section>

            {detail.groups.length > 0 && (
              <section className="fixed-sheet-group category-groups">
                <h3><span>자주 쓴 곳</span><SortTabs options={GROUP_SORTS} value={groupSort} onChange={setGroupSort} label="자주 쓴 곳 정렬" /></h3>
                <ul>
                  {groups.slice(0, GROUP_LIMIT).map((group) => (
                    <li key={group.name}>
                      <div className="category-group-label"><b>{group.name}</b><small>{group.count}건</small><span>{formatCurrency(group.amount)}원</span></div>
                      <span className="category-group-track"><i style={{ width: `${Math.max(4, (groupValue(group) / maxGroup) * 100)}%`, backgroundColor: category.color }} /></span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <button type="button" className="text-link category-sheet-more" onClick={() => close(() => navigate(`/expenses?category=${categoryId}&month=${month}`))}>
              지출 내역에서 보기<Icon name="chevronRight" size={14} strokeWidth={2.2} />
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  );
};

export default CategorySheet;
