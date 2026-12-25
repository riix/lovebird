import { useMemo, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import ToolHeader from './ToolHeader.jsx';
import { getCategory } from '../../constants/categories.js';
import { GIFT_CATEGORY, getSubcategory } from '../../constants/subcategories.js';
import { formatCurrency } from '../../utils/currency.js';
import { byNewest } from '../../utils/expenseStats.js';
import { groupGiftsByPerson } from '../../utils/gifts.js';
import { createKoreanMatcher } from '../../utils/hangul.js';
import { formatFullDay } from '../../utils/month.js';

const SEARCH_FROM = 6; // 이만큼 모이면 이름 찾기 칸이 나와요

// 한 건. 내 기록은 누르면 지출 수정 창이 열리고, 상대방 기록은 보기만 해요.
const GiftRow = ({ expense, onEdit }) => {
  const kind = getSubcategory(GIFT_CATEGORY, expense.gift.kind);
  const content = (
    <>
      <span className="gift-mark"><Icon name={kind.icon} size={18} /></span>
      <span className="gift-row-main">
        <b>{kind.label}{expense.memo && <> · {expense.memo}</>}</b>
        <span>{formatFullDay(expense.date)} <span className="expense-person"><i aria-hidden="true" />{expense.name}</span></span>
      </span>
      <span className="gift-row-amount">{formatCurrency(expense.amount)}<small>원</small></span>
    </>
  );
  const className = `gift-row${expense.person === 'partner' ? ' is-partner' : expense.person === 'gone' ? ' is-gone' : ''}`;
  return expense.person === 'me'
    ? <button type="button" className={className} onClick={() => onEdit(expense)}>{content}<span className="sr-only">수정</span></button>
    : <div className={className}>{content}</div>;
};

// 미니 경조사 장부(DESIGN.md 3.35): 지출에 적은 경조사를 사람별로 모아 봐요. 따로 저장하는 것 없이 지출 기록에서 가져와요.
const Gifts = ({ household, me, partner, expenses, onAddGift, onEditExpense }) => {
  const [query, setQuery] = useState('');
  const groups = useMemo(() => groupGiftsByPerson([...expenses].sort(byNewest)), [expenses]);
  const rows = groups.flatMap((group) => group.rows);
  const total = rows.reduce((sum, expense) => sum + expense.amount, 0);
  const searchable = groups.length >= SEARCH_FROM;
  const keyword = searchable ? query.trim() : '';
  const shown = useMemo(() => {
    if (!keyword) return groups;
    const matches = createKoreanMatcher(keyword);
    return groups.filter((group) => group.person && matches(group.person));
  }, [groups, keyword]);

  // 기록이 많아도 바로 누르게 목록 위에 둬요.
  const addButton = <button type="button" className="calc-record" onClick={onAddGift}><Icon name="plus" size={18} strokeWidth={2.2} />낸 경조사 추가하기</button>;

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page gifts-page">
        <ToolHeader title="미니 경조사 장부" />
        <div className="gifts">
          {rows.length > 0 ? (
            <>
              <section className="gift-total">
                <span>지금까지 낸 돈 · {rows.length}건</span>
                <b>{formatCurrency(total)}<small>원</small></b>
              </section>
              {addButton}
              {searchable && (
                <label className="search-field">
                  <Icon name="search" size={18} strokeWidth={2} />
                  <input type="search" enterKeyHint="search" value={query} placeholder="이름으로 찾기" aria-label="이름으로 찾기" onChange={(event) => setQuery(event.target.value)} />
                  {query && <button type="button" className="amount-clear" aria-label="지우기" onClick={() => setQuery('')}><Icon name="close" size={16} strokeWidth={2.4} /></button>}
                </label>
              )}
              {shown.map((group) => (
                <section className="gift-person" key={group.key}>
                  <h2><span>{group.person || '이름을 안 적은 기록'}</span><b>{formatCurrency(group.total)}원</b></h2>
                  {group.rows.map((expense) => <GiftRow key={expense.id} expense={expense} onEdit={onEditExpense} />)}
                </section>
              ))}
              {!shown.length && <p className="dashboard-empty">&apos;{keyword}&apos; 이름이 없어요.</p>}
            </>
          ) : (
            <section className="gift-empty">
              <h2>아직 적은 경조사가 없어요</h2>
              <p>지출을 추가할 때 &apos;{getCategory(GIFT_CATEGORY).label}&apos;에서 결혼, 돌, 장례, 기타를 고르면 여기에 사람별로 모여요.</p>
            </section>
          )}
          {!rows.length && addButton}
        </div>
      </div>
    </AppShell>
  );
};

export default Gifts;
