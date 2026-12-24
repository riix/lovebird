import { useState } from 'react';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import SortTabs from '../common/SortTabs.jsx';
import { LINE_OPTIONS } from './NewsTicker.jsx';
import useTickerAuto from '../../hooks/useTickerAuto.js';
import { MIN_NEWS, NEWS_GROUPS } from './newsLines.jsx';

// '뉴스티커' 시트(DESIGN.md 3.31): 대시보드에 보일 줄 수와 문구를 골라요. 문구는 소제목별 체크박스이고 줄 전체를 누를 수 있어요.
// '예시 문구로 보기'는 열 때마다 켜져 있고, 끄면 같은 자리에 짧은 이름만 보여요(저장하지 않아요).
const NewsSheet = ({ count, onCountChange, off, onOffChange, isCouple, notify, onClose }) => {
  const [examples, setExamples] = useState(true);
  const groups = NEWS_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => isCouple || !item.forTwo) }));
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
            <h2 id="news-sheet-title">뉴스티커</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="news-sheet-tools">
            <div className="sort-tabs"><button type="button" className={examples ? 'is-active is-pill' : ''} aria-pressed={examples} onClick={() => setExamples((value) => !value)}>예시 문구로 보기</button></div>
            <SortTabs options={LINE_OPTIONS} value={count} onChange={onCountChange} label="대시보드에 보이는 줄" />
          </div>
          <div className="month-sheet-body">
            <AutoSwitch />
            <p className="news-pick-note">켠 문구만 대시보드에 나와요</p>
            {groups.map((group) => (
              <section key={group.title} className="news-group">
                <h3>{group.title}</h3>
                <ul>
                  {group.items.map(({ key, name, example }) => (
                    <li key={key}>
                      <label className="news-check">
                        <input type="checkbox" checked={!off.includes(key)} onChange={() => toggle(key)} />
                        <i aria-hidden="true"><Icon name="check" size={16} strokeWidth={3} /></i>
                        <span className={examples ? 'is-example' : undefined}>{examples ? example : name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </>
      )}
    </BottomSheet>
  );
};

// 끄면 뉴스티커가 앞의 줄에 멈춰 있어요.
const AutoSwitch = () => {
  const [auto, setAuto] = useTickerAuto();
  return (
    <label className="repeat-toggle news-auto" htmlFor="news-auto">
      <span>자동으로 넘기기</span>
      <input id="news-auto" type="checkbox" role="switch" checked={auto} onChange={(event) => setAuto(event.target.checked)} />
      <i aria-hidden="true" />
    </label>
  );
};

export default NewsSheet;
