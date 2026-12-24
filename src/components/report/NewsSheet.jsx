import { useState } from 'react';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import SortTabs from '../common/SortTabs.jsx';
import NewsTicker, { LINE_OPTIONS } from './NewsTicker.jsx';
import { MIN_NEWS, NEWS_GROUPS } from './newsLines.jsx';

const NewsNote = ({ note }) => (note ? <small className="news-item-note">{note}</small> : null);
const NewsSentence = ({ name, line, reason, note }) => (line
  ? <span className="news-line">{line.node}<NewsNote note={note} /></span>
  : <span>{name} <small>{reason}</small><NewsNote note={note} /></span>);

// '뉴스티커' 시트(DESIGN.md 3.31): 대시보드에 보일 줄 수와 문구를 골라요.
// 맨 위에는 대시보드와 똑같이 도는 뉴스티커가 늘 있어서, 줄 수나 문구를 바꾸면 바로 보여요.
// 열면 켜 둔 문구 가운데 보고 있는 달에 나오는 문장만 점(•) 목록으로 보여요.
// '보여줄 항목 선택하기'를 누르면 소제목별 체크박스로 바뀌어요. 지금 나올 수 없는 문구는 이름과 이유. 고르면 바로 저장돼요.
// lines: 그달에 나올 수 있는 문구 [{ key, node }], reasonOf(key): 안 나오는 이유
const NewsSheet = ({ lines, reasonOf, count, onCountChange, off, onOffChange, isCouple, notify, onClose }) => {
  const [picking, setPicking] = useState(false);
  const groups = NEWS_GROUPS.map((group) => ({ ...group, items: group.items.filter((item) => isCouple || !item.forTwo) }));
  const keys = groups.flatMap((group) => group.items.map((item) => item.key));
  const onCount = keys.filter((key) => !off.includes(key)).length;
  const allOn = onCount === keys.length;
  const someOn = !allOn && onCount > 0;
  // 켜 둔 문구가 하나도 안 나오는 달엔 뉴스티커처럼 나머지를 대신 보여줘요.
  const pickedLines = lines.filter((line) => !off.includes(line.key));
  const isFallback = pickedLines.length === 0;
  const shownLines = isFallback ? lines : pickedLines;
  const shownGroups = groups
    .map(({ title, items }) => ({ title, lines: items.flatMap(({ key, note }) => { const line = shownLines.find((item) => item.key === key); return line ? { ...line, note } : []; }) }))
    .filter((group) => group.lines.length > 0);
  const notifyMin = () => notify('최소 한 개는 켜 두어야 해요.');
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
          <NewsTicker lines={shownLines} count={count} />
          <div className="news-sheet-tools">
            <div className="sort-tabs"><button type="button" className="news-pick-button is-active" onClick={() => setPicking((value) => !value)}>{picking ? '선택 마치기' : '보여줄 항목 선택하기'}</button></div>
            <SortTabs options={LINE_OPTIONS} value={count} onChange={onCountChange} label="대시보드에 보이는 줄" />
          </div>
          {picking ? (
            <>
              <div className="news-pick-all">
                <label className="news-check is-all">
                  <input type="checkbox" checked={allOn} ref={(input) => { if (input) input.indeterminate = someOn; }} onChange={toggleAll} />
                  <i aria-hidden="true"><Icon name={someOn ? 'minus' : 'check'} size={16} strokeWidth={3} /></i>
                  <span>전체 선택</span>
                </label>
                <p><span role="status">{keys.length}개 중 {onCount}개 선택</span> · 최소 한 개</p>
              </div>
              <div className="month-sheet-body" key="pick">
                <p className="news-note">켠 문구만 대시보드에 나와요</p>
                {groups.map((group) => (
                  <section key={group.title} className="news-group">
                    <h3>{group.title}</h3>
                    <ul>
                      {group.items.map(({ key, name, note }) => (
                        <li key={key}>
                          <label className="news-check">
                            <input type="checkbox" checked={!off.includes(key)} onChange={() => toggle(key)} />
                            <i aria-hidden="true"><Icon name="check" size={16} strokeWidth={3} /></i>
                            <NewsSentence name={name} line={lines.find((line) => line.key === key)} reason={reasonOf(key)} note={note} />
                          </label>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </>
          ) : (
            <div className="month-sheet-body" key="view" role="region" tabIndex={0} aria-labelledby="news-sheet-title">
              {isFallback && <p className="news-note">켜 둔 문구가 이 달엔 나오지 않아 나머지를 대신 보여줘요</p>}
              {shownGroups.map((group) => (
                <section key={group.title} className="news-group is-view">
                  <h3>{group.title}</h3>
                  <ul>{group.lines.map((line) => <li key={line.key} className="news-line">{line.node}<NewsNote note={line.note} /></li>)}</ul>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </BottomSheet>
  );
};

export default NewsSheet;
