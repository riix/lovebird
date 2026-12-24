import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import CategoryTrend from './CategoryTrend.jsx';
import ExpenseDayList from './ExpenseDayList.jsx';
import { getCategory } from '../../constants/categories.js';
import { formatCurrency, formatWonApprox } from '../../utils/currency.js';
import { getCategoryComparison, getCategoryDetail } from '../../utils/expenseStats.js';
import { tip, tipWhenCut } from '../../utils/tooltip.js';
import { formatMonth, formatShortMonth, shiftMonth } from '../../utils/month.js';
import SortTabs from '../common/SortTabs.jsx';
import useSlidingPill from '../../hooks/useSlidingPill.js';
import SpringBar from '../common/SpringBar.jsx';
import { onRovingKeyDown, rovingTabIndex } from '../../utils/rovingFocus.js';

const SPANS = [1, 3, 6];
const LIST_SORTS = [{ value: 'latest', label: '최신순' }, { value: 'amount', label: '고액순' }];
const GROUP_SORTS = [{ value: 'amount', label: '금액순' }, { value: 'count', label: '건수순' }];
const GROUP_LIMIT = 5;
const BAR_DELAY = 200; // 시트가 다 올라온 뒤 막대가 자라기 시작하기까지(ms)
const BAR_STAGGER = 50; // 막대마다 시차(ms)
const monthNumber = (value) => `${Number(value.slice(5))}월`;

// 막대 툴팁(DESIGN.md 3.28): 그달의 정확한 금액과 앞 달보다 얼마나 늘고 줄었는지. '지난달과 비교'와 같은 표기(↑ 금액 (퍼센트)).
const getBarLines = ({ month, amount, before }) => {
  const diff = amount - before;
  const beforeName = monthNumber(shiftMonth(month, -1));
  return [
    `${formatShortMonth(month)} ${amount ? `${formatCurrency(amount)}원` : '지출 없음'}`,
    !before ? (amount ? `${beforeName}엔 없던 지출이에요` : null)
      : !diff ? `${beforeName}과 같아요`
      : `${beforeName}보다 ${diff > 0 ? '↑' : '↓'} ${formatCurrency(Math.abs(diff))}원 (${Math.round((Math.abs(diff) / before) * 100)}%)`,
  ].filter(Boolean);
};

// 카테고리 상세 시트(DESIGN.md 3.16): '어디에 썼을까요'의 카테고리 줄이나 지출 목록의 카테고리 아이콘을 누르면 열려요.
// 위: 이름·기간(그 달/3개월/6개월)·합계. 스크롤 영역: 최근 6달 막대, 자주 쓴 곳(메모별 묶음), 날짜별 목록(읽기 전용).
// 맨 아래 '지출 내역에서 보기'는 이 카테고리를 고른 채로 지출 내역을 열어요.
const CategorySheet = ({ categoryId, month, expenses, onClose }) => {
  const navigate = useNavigate();
  const [span, setSpan] = useState(1);
  // 막대 애니메이션(DESIGN.md 3.16): 위 6개월 막대는 시트가 다 올라온 뒤, 아래 '자주 쓴 곳'은 화면에 보일 때 자라요.
  const [opened, setOpened] = useState(false);
  const groupsRef = useRef(null);
  const [groupsInView, setGroupsInView] = useState(false);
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
  const hasGroups = detail.groups.length > 0;
  // '자주 쓴 곳'은 목록 아래라 스크롤해야 보일 수 있어요. 30% 넘게 보이면 한 번만 켜요(기간을 바꿔 새로 생겨도 다시 지켜봐요).
  useEffect(() => {
    const node = groupsRef.current;
    if (!node || groupsInView) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setGroupsInView(true); return undefined; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { setGroupsInView(true); observer.disconnect(); }
    }, { threshold: 0.3 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasGroups, groupsInView]);
  const periodLabel = span === 1 ? formatShortMonth(month) : `${monthNumber(detail.from)} ~ ${monthNumber(month)}`;

  return (
    <BottomSheet className="category-sheet" labelledBy="category-sheet-title" onClose={onClose} onOpened={() => setOpened(true)}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="category-sheet-title">
              <span className="category-mark" style={{ '--category-color': category.color }}><CategoryIcon name={category.icon} size={17} /></span>
              {category.label}
            </h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="period-tabs" role="tablist" aria-label="기간" ref={periodRef} onKeyDown={onRovingKeyDown}>
            <span className="tab-pill" ref={periodPillRef} aria-hidden="true" />
            {SPANS.map((value) => (
              <button key={value} type="button" role="tab" aria-selected={span === value} tabIndex={rovingTabIndex(span === value)} className={span === value ? 'is-active' : ''} onClick={() => setSpan(value)}>
                {value === 1 ? formatMonth(month) : `${value}개월`}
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
            <section className={`category-bars${opened ? ' is-shown' : ''}`} aria-label="최근 6개월">
              {detail.bars.map((bar, index) => (
                <div key={bar.month} role="img" tabIndex={0} aria-label={getBarLines(bar).join(', ')} {...tip(() => getBarLines(bar).map((line) => <p key={line}>{line}</p>))} className={`category-bar has-tip${bar.inPeriod ? ' is-in' : ''}${bar.month === month ? ' is-current' : ''}`}>
                  <small>{bar.amount ? formatWonApprox(bar.amount).replace(' 원', '').replace('원', '') : ''}</small>
                  <span className="category-bar-track"><SpringBar value={bar.amount ? Math.max(4, (bar.amount / maxBar) * 100) : 0} start={opened} delay={BAR_DELAY + index * BAR_STAGGER} style={{ backgroundColor: category.color }} /></span>
                  <em>{bar.month === month && <>{month.slice(0, 4)}년<br /></>}{monthNumber(bar.month)}</em>
                </div>
              ))}
            </section>

            <section className="fixed-sheet-group category-sheet-list">
              <h3><span>지출 목록 <small>{detail.count}건</small></span>{detail.count > 1 && <SortTabs options={LIST_SORTS} value={listSort} onChange={setListSort} label="지출 목록 정렬" />}</h3>
              {detail.count
                ? <ExpenseDayList days={days} flat={listSort === 'amount'} />
                : <p className="dashboard-empty">{periodLabel}에는 {category.label} 지출이 없어요.</p>}
            </section>

            {hasGroups && (
              <section className="fixed-sheet-group category-groups">
                <h3><span>자주 쓴 곳</span><SortTabs options={GROUP_SORTS} value={groupSort} onChange={setGroupSort} label="자주 쓴 곳 정렬" /></h3>
                <ul ref={groupsRef} className={opened && groupsInView ? 'is-shown' : ''}>
                  {groups.slice(0, GROUP_LIMIT).map((group, index) => (
                    <li key={group.name}>
                      <div className="category-group-label"><b {...tipWhenCut(group.name)}>{group.name}</b><small>{group.count}건</small><span>{formatCurrency(group.amount)}원</span></div>
                      <span className="category-group-track"><SpringBar axis="x" value={Math.max(4, (groupValue(group) / maxGroup) * 100)} start={opened && groupsInView} delay={index * BAR_STAGGER} style={{ backgroundColor: category.color }} /></span>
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
