import { useState } from 'react';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import SortTabs from '../common/SortTabs.jsx';
import { LINE_OPTIONS } from './NewsTicker.jsx';
import useTickerAuto from '../../hooks/useTickerAuto.js';
import { MIN_NEWS, NEWS_GROUPS } from './newsLines.jsx';

const NewsPreview = ({ name, line, reason }) => (line
  ? <span className="news-line">{line.node}</span>
  : <span>{name} <small>{reason}</small></span>);

// '뉴스티커' 시트(DESIGN.md 3.31): 대시보드에 보일 줄 수와 문구를 골라요. 문구는 소제목별 체크박스이고 줄 전체를 누를 수 있어요.
// '미리보기'는 열 때마다 켜져 있고 보고 있는 달의 실제 문장이 나와요. 지금 나올 수 없는 문구는 이름과 이유, 끄면 짧은 이름만(저장하지 않아요).
// lines: 그달에 나올 수 있는 문구 [{ key, node }], reasonOf(key): 안 나오는 이유
const NewsSheet = ({ lines, reasonOf, count, onCountChange, off, onOffChange, isCouple, notify, onClose }) => {
  const [preview, setPreview] = useState(true);
  const groups = NEWS_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => isCouple || !item.forTwo) }));
  const keys = groups.flatMap((group) => group.items.map((item) => item.key));
  const onCount = keys.filter((key) => !off.includes(key)).length;
  const allOn = onCount === keys.length;
  const someOn = !allOn && onCount > 0;
  const notifyMin = () => notify('한 개는 켜 두어야 해요.');
  const toggle = (key) => {
    if (off.includes(key)) { onOffChange(off.filter((item) => item !== key)); return; }
    if (onCount <= MIN_NEWS) { notifyMin(); return; }
    onOffChange([...off, key]);
  };
  // 전체 선택: 모두 켜요. 이미 모두 켜져 있으면 맨 위 문구만 남기고 꺼요.
  const toggleAll = () => {
    if (!allOn) { onOffChange([]); return; }
    onOffChange(keys.slice(MIN_NEWS));
    notifyMin();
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
            <div className="sort-tabs"><button type="button" className={preview ? 'is-active is-pill' : ''} aria-pressed={preview} onClick={() => setPreview((value) => !value)}>미리보기</button></div>
            <SortTabs options={LINE_OPTIONS} value={count} onChange={onCountChange} label="대시보드에 보이는 줄" />
          </div>
          <div className="month-sheet-body">
            <AutoSwitch />
            <p className="news-pick-note">켠 문구만 대시보드에 나와요</p>
            <label className="news-check is-all">
              <input type="checkbox" checked={allOn} ref={(input) => { if (input) input.indeterminate = someOn; }} onChange={toggleAll} />
              <i aria-hidden="true"><Icon name={someOn ? 'minus' : 'check'} size={16} strokeWidth={3} /></i>
              <span>전체 선택</span>
            </label>
            {groups.map((group) => (
              <section key={group.title} className="news-group">
                <h3>{group.title}</h3>
                <ul>
                  {group.items.map(({ key, name }) => (
                    <li key={key}>
                      <label className="news-check">
                        <input type="checkbox" checked={!off.includes(key)} onChange={() => toggle(key)} />
                        <i aria-hidden="true"><Icon name="check" size={16} strokeWidth={3} /></i>
                        {preview ? <NewsPreview name={name} line={lines.find((line) => line.key === key)} reason={reasonOf(key)} /> : <span>{name}</span>}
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
