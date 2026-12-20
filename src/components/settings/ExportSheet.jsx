import { useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import { fetchExpensesForExport } from '../../services/exportExpenses.js';
import { canShareFile, createExportFile, downloadFile } from '../../utils/exportXlsx.js';
import { formatCurrency } from '../../utils/currency.js';
import { localToday } from '../../utils/month.js';
import { friendlyMessage } from '../../utils/errors.js';

// 'YYYY-MM-DD'에서 n달 전 1일
const monthStartBefore = (today, monthsBack) => {
  const [year, month] = today.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 - monthsBack, 1));
  return date.toISOString().slice(0, 10);
};
const shortDate = (date) => `${date.slice(0, 4)}년 ${Number(date.slice(5, 7))}월 ${Number(date.slice(8))}일`;

const getPeriods = (today) => [
  { value: 'month', label: '이번 달', fileLabel: 'month', since: monthStartBefore(today, 0) },
  { value: '3months', label: '최근 3개월', fileLabel: '3months', since: monthStartBefore(today, 2) },
  { value: 'all', label: '전체', fileLabel: 'all', since: null },
];

// 내 기록 내보내기(DESIGN.md 3.22): 기간을 고르면 기기 안에서 엑셀 파일(xlsx)을 만들어요.
// 휴대폰은 공유 시트(파일에 저장·카톡·메일)로, PC는 바로 내려받아요.
const ExportSheet = ({ householdId, names, anniversaryNames, onNotify, onClose }) => {
  const today = localToday();
  const periods = getPeriods(today);
  const [period, setPeriod] = useState('month');
  const [state, setState] = useState({ step: 'idle' }); // idle | working | empty | ready
  const fileRef = useRef(null);
  const selected = periods.find((item) => item.value === period);

  const choose = (value) => {
    if (state.step === 'working') return;
    setPeriod(value);
    setState({ step: 'idle' });
  };

  const make = async () => {
    setState({ step: 'working', count: 0 });
    try {
      const rows = await fetchExpensesForExport(householdId, {
        since: selected.since,
        onProgress: (count) => setState({ step: 'working', count }),
      });
      if (!rows.length) {
        setState({ step: 'empty' });
        return;
      }
      const total = rows.reduce((sum, row) => sum + Number(row.amount), 0);
      const file = await createExportFile(rows, { names, anniversaryNames }, `inko_${today}_${selected.fileLabel}.xlsx`);
      fileRef.current = file; // 파일 이름은 영문(일부 브라우저가 한글 이름을 'download'로 바꿔요)
      if (canShareFile(file)) {
        setState({ step: 'ready', count: rows.length, total, shareable: true });
        return;
      }
      downloadFile(file);
      setState({ step: 'ready', count: rows.length, total, shareable: false });
    } catch (err) {
      setState({ step: 'idle' });
      onNotify(friendlyMessage(err.message) || '파일을 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    }
  };

  const share = async () => {
    const file = fileRef.current;
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: file.name });
    } catch (err) {
      if (err?.name === 'AbortError') return; // 공유 시트를 그냥 닫은 경우
      downloadFile(file);
    }
  };

  const working = state.step === 'working';

  return (
    <BottomSheet className="export-sheet" labelledBy="export-sheet-title" onClose={onClose}>
      {(close) => (
        <>
          <div className="sheet-heading">
            <h2 id="export-sheet-title">내 기록 내보내기</h2>
            <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
          </div>
          <div className="month-sheet-body export-sheet-body">
            <p className="export-lead">두 사람 기록을 엑셀 파일로 받아요.</p>
            <div className="export-periods" role="radiogroup" aria-label="기간">
              {periods.map((item) => (
                <button key={item.value} type="button" role="radio" aria-checked={item.value === period} className={item.value === period ? 'is-selected' : undefined} onClick={() => choose(item.value)} disabled={working && item.value !== period}>
                  <span>
                    <b>{item.label}</b>
                    <small>{item.since ? `${shortDate(item.since)}부터` : '처음 기록부터'}</small>
                  </span>
                  {item.value === period && <Icon name="check" size={20} strokeWidth={2.4} />}
                </button>
              ))}
            </div>
            <div className="export-status" aria-live="polite">
              {working && <p>{state.count ? `${formatCurrency(state.count)}건 받는 중…` : '기록을 받는 중…'}</p>}
              {state.step === 'empty' && <p>이 기간에 기록이 없어요.</p>}
              {state.step === 'ready' && (
                <p><b>{formatCurrency(state.count)}건 · {formatCurrency(state.total)}원</b>{state.shareable ? ' 파일이 준비됐어요.' : ' 파일을 받았어요.'}</p>
              )}
            </div>
          </div>
          <div className="export-actions">
            {state.step === 'ready' && state.shareable ? (
              <>
                <button type="button" className="button-secondary" onClick={() => downloadFile(fileRef.current)}>내려받기</button>
                <button type="button" className="button-primary" onClick={share}>보내기·저장</button>
              </>
            ) : state.step === 'ready' ? (
              <>
                <button type="button" className="button-secondary" onClick={() => downloadFile(fileRef.current)}>다시 받기</button>
                <button type="button" className="button-primary" onClick={() => close()}>닫기</button>
              </>
            ) : (
              <button type="button" className="button-primary" onClick={make} disabled={working}>
                {working ? '만드는 중…' : '엑셀 파일 만들기'}
              </button>
            )}
          </div>
        </>
      )}
    </BottomSheet>
  );
};

export default ExportSheet;
