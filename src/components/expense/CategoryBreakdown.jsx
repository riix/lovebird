import { useId, useMemo } from 'react';
import Icon from '../layout/Icon.jsx';
import SortTabs from '../common/SortTabs.jsx';
import CategoryTrend from './CategoryTrend.jsx';
import useInView from '../../hooks/useInView.js';
import { categories } from '../../constants/categories.js';
import { formatCurrency } from '../../utils/currency.js';
import { getCategoryComparison, getExpenseStats } from '../../utils/expenseStats.js';
import { localToday } from '../../utils/month.js';

const SORTS = [{ value: 'category', label: '카테고리순' }, { value: 'amount', label: '고액순' }];
const LIMIT = 5; // 먼저 보여 주는 카테고리 수

// 처음 모습: 비교 꺼짐, 카테고리순(지출 기록 창과 같은 순서), 5개 뒤는 접힘. 저장하지 않아 다시 열면 이대로예요.
export const CATEGORY_VIEW = { compareOn: false, sort: 'category', open: false };

// 카테고리별 지출(DESIGN.md 3.16): 대시보드 '어디에 썼을까요'와 한 달 시트 '카테고리별'이 함께 써요. 한쪽만 따로 고치지 않아요.
// expenses: 셀 지출(각자 탭이면 그 사람 것만, 지난달 비교에 쓰니 모든 달). heading: 제목 요소. view·onViewChange: CATEGORY_VIEW 모양의 상태.
// onOpenCategory(카테고리 id): 줄을 눌렀을 때.
const CategoryBreakdown = ({ expenses, month, heading, className, view, onViewChange, onOpenCategory }) => {
  const moreId = useId();
  const [ref, inView] = useInView();
  const today = localToday();
  const amounts = useMemo(() => getExpenseStats(expenses, month).categories, [expenses, month]);
  const comparison = useMemo(() => getCategoryComparison(expenses, month), [expenses, month, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const change = (patch) => onViewChange({ ...view, ...patch });

  // 카테고리순은 categories에 적힌 순서 그대로, 고액순은 금액 큰 순.
  const byAmount = view.sort === 'amount';
  const spentRows = categories
    .map((category) => ({ ...category, amount: amounts[category.id] || 0 }))
    .filter((category) => category.amount)
    .sort((a, b) => (byAmount ? b.amount - a.amount : 0));
  // 지난달과 비교: 켜기 전엔 지난달 이야기가 없고, 켜면 지난달 막대와 금액·차이가 아래에 붙고, 지난달에만 쓴 카테고리도 0원으로 목록 끝에 나와요.
  const comparing = view.compareOn && comparison.hasHistory;
  const previousOnlyRows = comparing ? categories
    .map((category) => ({ ...category, amount: 0 }))
    .filter((category) => !amounts[category.id] && comparison.previousAmount(category.id))
    .sort((a, b) => (byAmount ? comparison.previousAmount(b.id) - comparison.previousAmount(a.id) : 0)) : [];
  const rows = [...spentRows, ...previousOnlyRows];
  // 비교 중엔 두 달을 통틀어 가장 큰 금액이 막대 끝이고, 작은 금액도 차이가 보이게 최소 길이를 줄여요.
  const max = Math.max(1, ...rows.map((category) => Math.max(category.amount, comparing ? comparison.previousAmount(category.id) : 0)));
  const barWidth = (amount) => (amount ? `${Math.min(100, Math.max(comparing ? 2 : 8, (amount / max) * 100))}%` : 0);
  // 고른 정렬의 앞 5개만 먼저, 나머지는 '4개 더 보기'로 펼쳐요(12/24 사용자). 막대 길이는 접힌 줄까지 모두 견준 값이라 펼쳐도 그대로예요.
  const moreRows = rows.slice(LIMIT);
  const renderRow = (category, index) => (
    <button type="button" className="category-row" key={category.id} style={{ '--reveal-order': index }} onClick={() => onOpenCategory(category.id)} aria-haspopup="dialog">
      <div className="category-main">
        <div className="category-label"><span className="category-bullet" style={{ backgroundColor: category.color }} />{category.label}<b>{formatCurrency(category.amount)}원</b></div>
        <div className="category-tracks">
          <div className="category-track"><span style={{ width: barWidth(category.amount), backgroundColor: category.color }} /></div>
          {comparison.hasHistory && <div className="category-track is-previous"><span style={{ width: comparing ? barWidth(comparison.previousAmount(category.id)) : 0, backgroundColor: category.color }} /></div>}
        </div>
      </div>
      {comparing && <CategoryTrend result={comparison.diff(category.id)} />}
      <span className="category-row-chevron" aria-hidden="true"><Icon name="chevronRight" size={16} strokeWidth={2.2} /></span>
    </button>
  );

  return (
    <section ref={ref} className={`${className} chart-reveal${inView ? ' is-inview' : ''}`}>
      {heading}
      <div className="category-tools">
        {comparison.hasHistory
          ? <button type="button" className="text-link pill-link compare-toggle" aria-pressed={comparing} onClick={() => change({ compareOn: !view.compareOn })}>지난달과 비교</button>
          : <span className="section-note">지난달 기록이 없어요</span>}
        {rows.length > 1 && <SortTabs options={SORTS} value={view.sort} onChange={(sort) => change({ sort })} label="카테고리 정렬" />}
      </div>
      <div className={`category-list${comparing ? ' is-comparing' : ''}`}>
        {rows.slice(0, LIMIT).map(renderRow)}
        {moreRows.length > 0 && (
          <div className={`category-more${view.open ? ' is-open' : ''}`}>
            <div className="category-more-rows" id={moreId}><div>
              {moreRows.map((category, index) => renderRow(category, LIMIT + index))}
            </div></div>
            <button type="button" className="text-link" onClick={() => change({ open: !view.open })} aria-expanded={view.open} aria-controls={moreId}>{view.open ? '접기' : `${moreRows.length}개 더 보기`}<Icon name="chevronDown" size={16} strokeWidth={2.2} /></button>
          </div>
        )}
        {!rows.length && <p className="dashboard-empty">지출을 기록하면 어디에 썼는지 여기에 보여요.</p>}
      </div>
    </section>
  );
};

export default CategoryBreakdown;
