import { getCategory } from '../constants/categories.js';

// 내 기록 내보내기 파일 형식(DESIGN.md 3.22). 가져오기도 이 머리글 이름으로 열을 찾으니 이름을 바꾸지 마세요.
export const EXPORT_SHEET_NAME = '내역';
export const EXPORT_COLUMNS = [
  { header: '날짜', width: 12 },
  { header: '시간', width: 8 },
  { header: '기록한 사람', width: 12 },
  { header: '카테고리', width: 10 },
  { header: '메모', width: 32 },
  { header: '금액', width: 12 },
  { header: '고정 지출', width: 10 },
  { header: '기념일', width: 14 },
];

// 엑셀 수식 막기: =, +, -, @ (탭·줄바꿈 포함)로 시작하는 글자는 앞에 ' 하나를 붙여 글자로 남겨요.
// 가져오기는 이 ' 하나를 떼서 되돌려요.
const FORMULA_START = /^[=+\-@\t\r\n]/;
export const toSafeText = (value) => {
  const text = String(value ?? '').trim();
  return FORMULA_START.test(text) ? `'${text}` : text;
};

const timeFormat = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
const formatTime = (iso) => (iso ? timeFormat.format(new Date(iso)) : '');

// 'YYYY-MM-DD' → 엑셀 날짜 셀. 시간대가 끼지 않게 UTC 자정으로 만들어요.
const toExcelDate = (value) => {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
};

const text = (value) => {
  const safe = toSafeText(value);
  return safe ? { value: safe, type: String } : null;
};

// 원본 행 → 엑셀 행(머리글 포함). names: { userId: 이름 }, anniversaryNames: { id: 이름 }
export const buildExportRows = (rows, { names = {}, anniversaryNames = {} } = {}) => [
  EXPORT_COLUMNS.map(({ header }) => ({ value: header, fontWeight: 'bold' })),
  ...rows.map((row) => [
    { value: toExcelDate(row.expense_date), type: Date, format: 'yyyy-mm-dd' },
    text(formatTime(row.created_at)),
    text(row.user_id == null ? '탈퇴한 사람' : names[row.user_id] || '알 수 없음'),
    text(getCategory(row.category).label),
    text(row.memo),
    { value: Number(row.amount), type: Number, format: '#,##0' },
    row.recurring_id ? { value: '예', type: String } : null,
    row.anniversary_id ? text(anniversaryNames[row.anniversary_id]) : null,
  ]),
];

// 파일 만들기. xlsx 라이브러리는 이때 처음 불러와요(앱 첫 화면 속도에 영향 없음).
export const createExportFile = async (rows, options, fileName) => {
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  const blob = await writeXlsxFile(buildExportRows(rows, options), {
    sheet: EXPORT_SHEET_NAME,
    columns: EXPORT_COLUMNS.map(({ width }) => ({ width })),
    stickyRowsCount: 1,
  }).toBlob();
  return new File([blob], fileName, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
};

// 휴대폰 공유 시트로 보낼 수 있는지(아이폰 '파일에 저장'·카톡·메일 등)
export const canShareFile = (file) => {
  try {
    return typeof navigator !== 'undefined' && !!navigator.canShare?.({ files: [file] });
  } catch {
    return false;
  }
};

export const downloadFile = (file) => {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
