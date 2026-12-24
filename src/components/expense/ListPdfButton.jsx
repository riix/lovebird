import { useEffect, useRef, useState } from 'react';
import Icon from '../layout/Icon.jsx';
import BottomSheet from '../common/BottomSheet.jsx';
import ListPdfPreview from './ListPdfPreview.jsx';
import { canShareFile, downloadFile, shareFile } from '../../utils/shareFile.js';
import { friendlyMessage } from '../../utils/errors.js';

const isPc = () => Boolean(window.matchMedia?.('(hover: hover) and (pointer: fine)').matches);
const canShareFiles = () => canShareFile(new File([''], 'list.pdf', { type: 'application/pdf' }));

// 지출 내역 목록 위 'PDF 내려받기' 버튼(DESIGN.md 3.29). 지금 보고 있는 목록 그대로 PDF 파일을 만들어요.
// PC는 바로 내려받고, 휴대폰은 시트에서 보내거나 저장해요(파일을 다 만든 뒤 눌러야 공유 창이 열려서 한 번 더 눌러요).
// getList: 누른 순간의 목록({ list, summary, fileName })을 돌려주는 함수
const ListPdfButton = ({ getList, onNotify }) => {
  const [working, setWorking] = useState(false);
  const [sheet, setSheet] = useState(null); // { list, summary, file }
  const run = useRef(0); // 시트를 닫거나 화면을 떠나면 만들던 결과를 버려요
  useEffect(() => () => { run.current += 1; }, []);

  const make = async () => {
    if (working) return;
    const current = run.current += 1;
    const { list, summary, fileName } = getList();
    const useSheet = !isPc() && canShareFiles();
    setWorking(true);
    if (useSheet) setSheet({ list, summary, file: null });
    try {
      const { createListPdf } = await import('../../utils/exportPdf.js');
      const file = await createListPdf({ ...list, summary }, fileName);
      if (run.current !== current) return;
      if (useSheet) setSheet({ list, summary, file });
      else { downloadFile(file); onNotify('PDF 파일을 받았어요.'); }
    } catch (err) {
      if (run.current !== current) return;
      setSheet(null);
      onNotify(friendlyMessage(err?.message));
    }
    setWorking(false);
  };
  const closeSheet = () => { run.current += 1; setSheet(null); setWorking(false); };

  return (
    <>
      <button type="button" className="list-pdf" aria-label="PDF 내려받기" aria-busy={working || undefined} disabled={working} onClick={make}>
        <Icon name="download" size={16} strokeWidth={2} />{working ? '만드는 중…' : <span>PDF<span className="list-pdf-more"> 내려받기</span></span>}
      </button>
      {sheet && (
        <BottomSheet className="export-sheet" labelledBy="list-pdf-title" onClose={closeSheet}>
          {(close) => (
            <>
              <div className="sheet-heading">
                <h2 id="list-pdf-title">PDF 내려받기</h2>
                <button type="button" className="sheet-close" onClick={() => close()} aria-label="닫기"><Icon name="close" size={18} strokeWidth={2.2} /></button>
              </div>
              <div className="month-sheet-body export-sheet-body list-pdf-body">
                <p className="export-lead">지금 보고 있는 목록을 그대로 담아요.</p>
                <ListPdfPreview list={sheet.list} summary={sheet.summary} />
                <div className="export-status" aria-live="polite">
                  <p><b>{sheet.summary}</b>{sheet.file ? ' 파일이 준비됐어요.' : ' 만드는 중…'}</p>
                </div>
              </div>
              <div className="export-actions">
                <button type="button" className="button-secondary" onClick={() => downloadFile(sheet.file)} disabled={!sheet.file}>내려받기</button>
                <button type="button" className="button-primary" onClick={() => shareFile(sheet.file)} disabled={!sheet.file}>보내기·저장</button>
              </div>
            </>
          )}
        </BottomSheet>
      )}
    </>
  );
};

export default ListPdfButton;
