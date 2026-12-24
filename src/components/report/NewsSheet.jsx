import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import SortTabs from '../common/SortTabs.jsx';
import { LINE_OPTIONS } from './NewsTicker.jsx';

// 'N월 한눈에 보기' 시트(DESIGN.md 3.31): 뉴스티커에 돌아가는 문구를 모두 목록으로. 맨 위에서 대시보드에 보일 줄 수를 골라요.
const NewsSheet = ({ title, lines, count, onCountChange, onClose }) => (
  <BottomSheet className="news-sheet" labelledBy="news-sheet-title" onClose={onClose}>
    {(close) => (
      <>
        <div className="sheet-heading">
          <h2 id="news-sheet-title">{title}</h2>
          <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
        </div>
        <div className="news-sheet-count">
          <span>대시보드에 보이는 줄</span>
          <SortTabs options={LINE_OPTIONS} value={count} onChange={onCountChange} label="대시보드에 보이는 줄" />
        </div>
        <ul className="month-sheet-body news-list">
          {lines.map((line) => <li key={line.key} className="news-line">{line.node}</li>)}
        </ul>
      </>
    )}
  </BottomSheet>
);

export default NewsSheet;
