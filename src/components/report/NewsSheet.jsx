import { useState } from 'react';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import SortTabs from '../common/SortTabs.jsx';
import { LINE_OPTIONS } from './NewsTicker.jsx';
import { MIN_NEWS, NEWS_GROUPS } from './newsLines.jsx';

// 'N월 한눈에 보기' 시트(DESIGN.md 3.31): 그달 문구를 소제목별로 모두, 금액은 정확하게(뉴스티커에서 끈 문구도 보여요).
// 맨 위에서 대시보드에 보일 줄 수를 고르고, '문구 고르기'를 누르면 같은 자리에서 문구 이름이 적힌 알약을 눌러 켜고 꺼요('예시 문구로 보기'를 켜면 이름 대신 예시 문장).
const NewsSheet = ({ title, lines, count, onCountChange, off, onOffChange, isCouple, notify, onClose }) => {
  const [picking, setPicking] = useState(false);
  const [examples, setExamples] = useState(false); // 예시 문구로 보기: 저장하지 않고, 고르기를 마치거나 시트를 닫으면 꺼져요
  const lineOf = (key) => lines.find((line) => line.key === key);
  const groups = NEWS_GROUPS
    .map((group) => ({ ...group, items: group.items.filter((item) => (picking ? isCouple || !item.forTwo : lineOf(item.key))) }))
    .filter((group) => group.items.length);
  const toggle = (key) => {
    if (off.includes(key)) { onOffChange(off.filter((item) => item !== key)); return; }
    const left = groups.flatMap((group) => group.items).filter((item) => !off.includes(item.key)).length;
    if (left <= MIN_NEWS) { notify('두 개는 켜 두어야 해요.'); return; }
    onOffChange([...off, key]);
  };
  return (
    <BottomSheet className="news-sheet" labelledBy="news-sheet-title" onClose={onClose}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="news-sheet-title">{picking ? '문구 고르기' : title}</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="news-sheet-tools">
            {picking ? (
              <>
                <button type="button" className="text-link" onClick={() => { setPicking(false); setExamples(false); }}>다 골랐어요</button>
                <div className="sort-tabs"><button type="button" className={examples ? 'is-active is-pill' : ''} aria-pressed={examples} onClick={() => setExamples((value) => !value)}>예시 문구로 보기</button></div>
              </>
            ) : (
              <>
                <SortTabs options={LINE_OPTIONS} value={count} onChange={onCountChange} label="대시보드에 보이는 줄" />
                <button type="button" className="text-link" onClick={() => setPicking(true)}>문구 고르기</button>
              </>
            )}
          </div>
          <div className="month-sheet-body" key={picking ? 'pick' : 'all'}>
            {picking && <p className="news-pick-note">켠 문구만 대시보드에 나와요</p>}
            {groups.map((group) => (
              <section key={group.title} className="news-group">
                <h3>{group.title}</h3>
                <ul className={picking ? `news-chips${examples ? ' is-examples' : ''}` : undefined}>
                  {group.items.map(({ key, name, example }) => (picking ? (
                    <li key={key}>
                      <button type="button" className={`news-chip${off.includes(key) ? '' : ' is-on'}`} aria-pressed={!off.includes(key)} onClick={() => toggle(key)}>
                        <Icon name="check" size={16} strokeWidth={2.4} />
                        <span className={examples ? 'news-line' : undefined}>{examples ? example : name}</span>
                      </button>
                    </li>
                  ) : <li key={key} className="news-line">{lineOf(key).detail}</li>))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </BottomSheet>
  );
};

export default NewsSheet;
