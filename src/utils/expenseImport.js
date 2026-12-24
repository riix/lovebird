import { categories } from '../constants/categories.js';

// 파일에서 기록 가져오기(DESIGN.md 3.23): 파일은 기기 안에서만 읽고, 여기서 줄마다 검사해요.
// 형식은 '기록 내보내기'(3.22)와 같아요. 첫 줄 머리글, 머리글 이름으로 열을 찾아요(순서 무관).
// 필수 '날짜'·'금액', 선택 '카테고리'·'메모'. 다른 열('기록한 사람' 등)은 무시해요(모두 '나'로 들어가요).

export const IMPORT_MAX_FILE_BYTES = 5 * 1024 * 1024;
export const IMPORT_MAX_ROWS = 10000;
export const IMPORT_BATCH_SIZE = 500;
export const IMPORT_MIN_DATE = '2000-01-01';
const MAX_AMOUNT = 999999999;
const MEMO_MAX = 200;

const HEADERS = {
  date: ['날짜', '일자', '사용일', '결제일'],
  amount: ['금액', '사용금액', '결제금액'],
  category: ['카테고리', '분류'],
  memo: ['메모', '내용', '사용처'],
};

const normalize = (value) => String(value ?? '').replace(/\s+/g, '').toLowerCase();

const categoryByName = new Map(categories.flatMap((item) => [[normalize(item.label), item.id], [normalize(item.id), item.id], ...(item.oldLabels || []).map((label) => [normalize(label), item.id])]));

const pad = (value) => String(value).padStart(2, '0');

const isRealDate = (year, month, day) => {
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
};

// 엑셀 날짜 셀(Date, UTC 자정 기준), 날짜 일련번호, '2026-12-20'·'2026.12.20'·'2026/12/20' 글자를 받아요.
export const parseImportDate = (value) => {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    // 내보내기는 UTC 자정으로 써요. 시각이 붙은 셀도 날짜 부분만 써요.
    return `${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())}`;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    // 날짜 서식이 없는 일련번호(1900 기준). 2000~2100년 사이만 날짜로 봐요.
    if (value < 36526 || value > 73051) return null;
    const date = new Date(Math.round((Math.floor(value) - 25569) * 86400000));
    return parseImportDate(date);
  }
  const text = String(value ?? '').trim();
  const match = text.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})\s*[.일]?(?:\s*\(.\))?(?:\s+.*)?$/);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  if (!isRealDate(year, month, day)) return null;
  return `${year}-${pad(month)}-${pad(day)}`;
};

// 숫자 셀이나 '12,000'·'12,000원' 글자. 1원~999,999,999원 정수만.
export const parseImportAmount = (value) => {
  let number = value;
  if (typeof value === 'string') {
    const text = value.replace(/[\s,원₩]/g, '');
    if (!/^\d+$/.test(text)) return null;
    number = Number(text);
  }
  if (typeof number !== 'number' || !Number.isInteger(number) || number < 1 || number > MAX_AMOUNT) return null;
  return number;
};

// 메모: 내보내기가 수식 막으려고 앞에 붙인 ' 하나를 떼요. 줄바꿈·제어 문자는 빈칸으로, 200자까지.
export const parseImportMemo = (value) => {
  if (value === null || value === undefined) return '';
  let text = value instanceof Date ? parseImportDate(value) || '' : String(value);
  if (/^'[=+\-@\t\r\n]/.test(text)) text = text.slice(1);
  // eslint-disable-next-line no-control-regex
  text = text.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
  return text.slice(0, MEMO_MAX).trim();
};

const findColumns = (headerRow) => {
  const names = (headerRow || []).map(normalize);
  return Object.fromEntries(Object.entries(HEADERS).map(([key, candidates]) => {
    const wanted = candidates.map(normalize);
    return [key, names.findIndex((name) => wanted.includes(name))];
  }));
};

const isBlank = (value) => value === null || value === undefined || String(value).trim() === '';

// rows: 첫 시트의 줄 목록(각 줄은 칸 값 배열). today·maxDate: 'YYYY-MM-DD'.
// 돌려주는 값: { error } 또는 { items, unknownCategories }
// items: { line, date, amount, category, memo, sourceCategory, problem }
export const parseImportRows = (rows, { maxDate }) => {
  if (!rows?.length) return { error: '파일에 기록이 없어요.' };
  const columns = findColumns(rows[0]);
  if (columns.date < 0 || columns.amount < 0) {
    return { error: "첫 줄에 '날짜'와 '금액' 머리글이 있어야 해요. 잉꼬에서 내보낸 파일을 올려 주세요." };
  }
  const body = rows.slice(1);
  const items = [];
  const unknownCategories = new Map();
  body.forEach((row, index) => {
    const cell = (key) => (columns[key] >= 0 ? row?.[columns[key]] : null);
    if (Object.values(columns).every((col) => col < 0 || isBlank(row?.[col]))) return; // 빈 줄은 건너뛰어요
    const line = index + 2; // 엑셀 줄 번호(머리글이 1줄)
    const date = parseImportDate(cell('date'));
    const amount = parseImportAmount(cell('amount'));
    const sourceCategory = isBlank(cell('category')) ? '' : String(cell('category')).trim().slice(0, 40);
    const known = sourceCategory ? categoryByName.get(normalize(sourceCategory)) : 'other';
    if (!known) unknownCategories.set(sourceCategory, (unknownCategories.get(sourceCategory) || 0) + 1);
    let problem = '';
    if (!date) problem = '날짜를 읽을 수 없어요';
    else if (date < IMPORT_MIN_DATE) problem = '2000년 전 날짜예요';
    else if (date > maxDate) problem = '이번 달 뒤 날짜예요';
    else if (amount === null) problem = '금액은 1원~999,999,999원 정수만 돼요';
    items.push({
      line,
      date: date || '',
      amount: amount || 0,
      category: known || 'other',
      sourceCategory: known ? '' : sourceCategory,
      memo: parseImportMemo(cell('memo')),
      problem,
    });
  });
  if (!items.length) return { error: '파일에 기록이 없어요.' };
  if (items.length > IMPORT_MAX_ROWS) return { error: `한 번에 ${IMPORT_MAX_ROWS.toLocaleString('ko-KR')}건까지 가져올 수 있어요. 파일을 나눠 주세요.` };
  return { items, unknownCategories: [...unknownCategories.entries()].map(([name, count]) => ({ name, count })) };
};

const keyOf = (item) => `${item.date}|${item.amount}|${item.memo}`;

// 이미 있는 기록 찾기: 날짜·금액·메모가 같은 기록. 같은 기록이 가계부에 2건이면 파일의 같은 기록 2건까지 '이미 있음'.
// 그래서 같은 날 같은 금액을 두 번 쓴 것도, 하나만 있던 가계부에는 하나만 새로 들어가요.
export const markDuplicates = (items, existing) => {
  const left = new Map();
  existing.forEach((expense) => {
    const key = keyOf({ date: expense.date, amount: expense.amount, memo: (expense.memo || '').trim() });
    left.set(key, (left.get(key) || 0) + 1);
  });
  return items.map((item) => {
    if (item.problem) return { ...item, duplicate: false };
    const key = keyOf(item);
    const count = left.get(key) || 0;
    if (count > 0) left.set(key, count - 1);
    return { ...item, duplicate: count > 0 };
  });
};

export const chunk = (list, size) => {
  const result = [];
  for (let index = 0; index < list.length; index += size) result.push(list.slice(index, index + size));
  return result;
};
