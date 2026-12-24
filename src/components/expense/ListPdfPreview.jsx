import { buildListRows } from '../../utils/listRows.js';

const PREVIEW_ROWS = 5;

// PDF 시트의 미리보기(DESIGN.md 3.29): 지금 뽑는 목록의 윗부분을 종이처럼 보여 줘요. 보기만 하는 그림이라 눌리지 않고, 화면 읽기에서도 빼요.
const ListPdfPreview = ({ list, summary }) => {
  const { days, title, conditions, flat, wideDate } = list;
  const allRows = buildListRows(days, { flat, wideDate });
  const rows = allRows.slice(0, PREVIEW_ROWS);
  return (
    <div className={`pdf-preview${allRows.length > PREVIEW_ROWS ? ' is-cut' : ''}`} aria-hidden="true">
      <div className="pdf-preview-head"><b>{title}</b><span>{summary}</span></div>
      {conditions && <p>{conditions}</p>}
      <table>
        <thead>
          <tr><th>날짜</th><th className="is-memo">메모</th><th>카테고리</th><th>기록한 사람</th><th className="is-amount">금액</th>{!flat && <th className="is-amount">하루 합계</th>}</tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index} className={`${row.startsDay ? 'starts-day' : ''}${row.planned ? ' is-planned' : ''}`}>
              <td>{row.startsDay && row.date}</td>
              <td className="is-memo">{row.highlighted ? <mark>{row.memo}</mark> : row.memo}</td>
              <td>{row.category}</td>
              <td>{row.name}</td>
              <td className="is-amount">{row.amount}</td>
              {!flat && <td className="is-amount is-total">{row.dayTotal}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default ListPdfPreview;
