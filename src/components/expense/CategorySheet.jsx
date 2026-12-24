import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import CategoryBars from './CategoryBars.jsx';
import CategoryIcon from './CategoryIcon.jsx';
import CategoryTrend from './CategoryTrend.jsx';
import ExpenseDayList from './ExpenseDayList.jsx';
import { getCategory } from '../../constants/categories.js';
import { formatCurrency, formatWonApprox } from '../../utils/currency.js';
import { getCategoryComparison, getCategoryDetail } from '../../utils/expenseStats.js';
import { tipWhenCut } from '../../utils/tooltip.js';
import { formatMonth, formatShortMonth } from '../../utils/month.js';
import SortTabs from '../common/SortTabs.jsx';
import useMediaQuery, { SPLIT_UP } from '../../hooks/useMediaQuery.js';
import useSlidingPill from '../../hooks/useSlidingPill.js';
import SpringBar from '../common/SpringBar.jsx';
import { onRovingKeyDown, rovingTabIndex } from '../../utils/rovingFocus.js';

const SPANS = [1, 3, 6];
const LIST_SORTS = [{ value: 'latest', label: '최신순' }, { value: 'amount', label: '고액순' }];
const GROUP_SORTS = [{ value: 'amount', label: '고액순' }, { value: 'count', label: '건수순' }];
const GROUP_LIMIT = 5;
const BAR_STAGGER = 50; // 막대마다 시차(ms)
const monthNumber = (value) => `${Number(value.slice(5))}월`;

// 카테고리 상세 시트(DESIGN.md 3.16): '어디에 썼을까요'의 카테고리 줄이나 지출 목록의 카테고리 아이콘을 누르면 열려요.
// 위: 이름·기간(그 달/3개월/6개월)·합계. 스크롤 영역: 최근 3달 막대('6개월'이면 여섯 달), 자주 쓴 곳(메모별 묶음), 날짜별 목록(읽기 전용).
// 맨 아래 '지출 내역에서 보기'는 이 카테고리(와 person)를 고른 채로 지출 내역을 열어요.
// person { tone, name }: 한 달 시트의 각자 탭에서 열 때만. expenses도 그 사람 것만 받아 모든 숫자가 누른 줄과 같고, 제목에 이름이 붙어요.
const CategorySheet = ({ categoryId, month, expenses, person, onClose }) => {
  const navigate = useNavigate();
  // PC(1200px 이상)는 좌우 두 칸: 왼쪽 기간·합계·막대·자주 쓴 곳, 오른쪽 지출 목록. Tab 순서가 보이는 순서와 같도록 놓는 순서 자체를 바꿔요.
  const split = useMediaQuery(SPLIT_UP);
  const [span, setSpan] = useState(1);
  // 막대 애니메이션(DESIGN.md 3.16): 위 월별 막대는(CategoryBars) 시트가 다 올라온 뒤, 아래 '자주 쓴 곳'은 화면에 보일 때 자라요.
  const [opened, setOpened] = useState(false);
  const groupsRef = useRef(null);
  const [groupsInView, setGroupsInView] = useState(false);
  // 기간 탭: 흰 선택 배경이 다른 기간으로 스프링처럼 미끄러져 가요(DESIGN.md 3.16).
  const { containerRef: periodRef, pillRef: periodPillRef } = useSlidingPill({ target: '.is-active', deps: [span, split] });
  const [listSort, setListSort] = useState('latest');
  const [groupSort, setGroupSort] = useState('amount');
  const category = getCategory(categoryId);
  const detail = getCategoryDetail(expenses, categoryId, month, span, category.label);
  const trend = getCategoryComparison(expenses, month).compare(categoryId);
  // 자주 쓴 곳: 고액순(기본) 또는 건수순(같으면 금액 큰 쪽). 막대는 고른 기준의 크기.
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
  }, [hasGroups, groupsInView, split]);
  const periodLabel = span === 1 ? formatShortMonth(month) : `${monthNumber(detail.from)} ~ ${monthNumber(month)}`;

  const summary = (
    <>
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
    </>
  );
  const expenseList = (
    <section className="fixed-sheet-group category-sheet-list">
      <h3><span>지출 목록 <small>{detail.count}건</small></span>{detail.count > 1 && <SortTabs options={LIST_SORTS} value={listSort} onChange={setListSort} label="지출 목록 정렬" />}</h3>
      {detail.count
        ? <ExpenseDayList days={days} flat={listSort === 'amount'} />
        : <p className="dashboard-empty">{periodLabel}에는 {category.label} 지출이 없어요.</p>}
    </section>
  );
  const groupList = hasGroups && (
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
  );

  return (
    <BottomSheet className="category-sheet is-wide" labelledBy="category-sheet-title" onClose={onClose} onOpened={() => setOpened(true)}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="category-sheet-title">
              <span className="category-mark" style={{ '--category-color': category.color }}><CategoryIcon name={category.icon} size={17} /></span>
              <span className="category-sheet-name">{category.label}{person && ` · ${person.name}`}</span>
            </h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          {!split && summary}
          <div className="month-sheet-body">
            <div className="sheet-col is-pinned">
              {split && summary}
              <CategoryBars bars={detail.bars} month={month} wide={span === 6} color={category.color} opened={opened} />
              {split && groupList}
            </div>
            <div className="sheet-col">
              {expenseList}
              {!split && groupList}
              <button type="button" className="text-link category-sheet-more" onClick={() => close(() => navigate(`/expenses?${person ? `person=${person.tone}&` : ''}category=${categoryId}&month=${month}`))}>
                지출 내역에서 보기<Icon name="chevronRight" size={14} strokeWidth={2.2} />
              </button>
            </div>
          </div>
        </>
      )}
    </BottomSheet>
  );
};

export default CategorySheet;
