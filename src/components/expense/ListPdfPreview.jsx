import { useLayoutEffect, useRef, useState } from 'react';
import { LIST_BRAND, buildListRows } from '../../utils/listRows.js';

const PREVIEW_ROWS = 10; // 화면이 낮으면 이보다 적게 보여요(남는 높이에 맞춰 잘려요)

// PDF 시트의 미리보기(DESIGN.md 3.29): 지금 뽑는 목록의 윗부분을 종이처럼 보여 줘요. 보기만 하는 그림이라 눌리지 않고, 화면 읽기에서도 빼요.
const ListPdfPreview = ({ list }) => {
  const { days, title, count, total, conditions, flat, newestFirst, wideDate } = list;
  const allRows = buildListRows(days, { flat, newestFirst, wideDate });
  const hasTotals = allRows.some((row) => row.runningTotal);
  const rows = allRows.slice(0, PREVIEW_ROWS);
  // 줄이 더 있거나 시트 높이에 잘렸을 때만 아래를 흐려요.
  const ref = useRef(null);
  const [clipped, setClipped] = useState(false);
  useLayoutEffect(() => {
    const node = ref.current;
    const check = () => setClipped(node.scrollHeight > node.clientHeight + 2);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={`pdf-preview${clipped || allRows.length > PREVIEW_ROWS ? ' is-cut' : ''}`} aria-hidden="true">
      <div className="pdf-preview-head">
        <div><b><i>{LIST_BRAND}</i> · {title}</b>{conditions && <p>{conditions}</p>}</div>
        <div className="is-sum"><p>{count}</p><strong>{total}</strong></div>
      </div>
      <table>
        <thead>
          <tr><th>날짜</th><th className="is-memo">메모</th><th>카테고리</th><th>기록한 사람</th><th className="is-amount">금액</th>{hasTotals && <th className="is-amount">누적 합계</th>}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className={`${row.startsDay ? 'starts-day' : ''}${row.shaded ? ' is-shaded' : ''}${row.planned ? ' is-planned' : ''}`}>
              <td>{row.startsDay && row.date}</td>
              <td className="is-memo"><div><span>{row.highlighted ? <mark>{row.memo}</mark> : row.memo}</span>{row.visit && <small>{row.visit}</small>}</div></td>
              <td>{row.category}</td>
              <td>{row.name}</td>
              <td className="is-amount">{row.amount}</td>
              {hasTotals && <td className="is-amount">{row.runningTotal}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ListPdfPreview;
