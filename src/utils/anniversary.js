import KoreanLunarCalendar from 'korean-lunar-calendar';

// 가족 기념일(DESIGN.md 3.18). 매년 반복되고, 음력이면 해마다 양력으로 바꿔요(윤달은 평달 기준).
// 설날·추석은 등록하지 않아도 보여줘요(설정에서 끌 수 있음, 기기마다 저장).

export const ANNIVERSARY_KINDS = [
  { id: 'birthday', label: '생일' },
  { id: 'wedding', label: '결혼기념일' },
  { id: 'memorial', label: '제사' },
  { id: 'other', label: '기타' },
];
export const getAnniversaryKind = (id) => ANNIVERSARY_KINDS.find((kind) => kind.id === id) || ANNIVERSARY_KINDS[3];
export const ANNIVERSARY_NAME_MAX_LENGTH = 12;

const HOLIDAYS = [
  { id: 'holiday-seollal', name: '설날', month: 1, day: 1 },
  { id: 'holiday-chuseok', name: '추석', month: 8, day: 15 },
];

const HOLIDAYS_KEY = 'inko.showHolidays';
export const readShowHolidays = () => {
  try { return window.localStorage.getItem(HOLIDAYS_KEY) !== '0'; } catch { return true; }
};
export const writeShowHolidays = (value) => {
  try { window.localStorage.setItem(HOLIDAYS_KEY, value ? '1' : '0'); } catch { /* 저장 못 해도 이번엔 적용 */ }
};

const DAY_MS = 86400000;
const pad = (value) => String(value).padStart(2, '0');
const toUtc = (date) => Date.parse(`${date}T00:00:00Z`);
const fromUtc = (time) => new Date(time).toISOString().slice(0, 10);
export const addDays = (date, days) => fromUtc(toUtc(date) + days * DAY_MS);
export const daysBetween = (from, to) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS);

const calendar = new KoreanLunarCalendar();
const lunarCache = new Map();
// 음력 → 양력 YYYY-MM-DD. 그해 그달에 30일이 없으면 29일로. 변환 범위 밖이면 null.
export const lunarToSolar = (year, month, day) => {
  const key = `${year}-${month}-${day}`;
  if (lunarCache.has(key)) return lunarCache.get(key);
  let result = null;
  for (let value = day; value >= Math.min(day, 29); value -= 1) {
    if (calendar.setLunarDate(year, month, value, false)) {
      const solar = calendar.getSolarCalendar();
      result = `${solar.year}-${pad(solar.month)}-${pad(solar.day)}`;
      break;
    }
  }
  lunarCache.set(key, result);
  return result;
};

// 양력 기념일의 그해 날짜. 2월 29일·31일처럼 없는 날은 그달 말일.
const solarDate = (year, month, day) => {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad(month)}-${pad(Math.min(day, last))}`;
};

export const formatAnniversaryDate = ({ month, day, isLunar }) => `${isLunar ? '음력 ' : ''}${month}월 ${day}일`;
export const formatLunarShort = ({ month, day }) => `음 ${month}.${day}`;

// from~to(YYYY-MM-DD, 포함) 사이에 돌아오는 기념일. 날짜순.
// 항목: { key, id, name, kind, date, isLunar, month, day, expectedAmount, holiday, anniversary }
export const getOccurrences = (anniversaries, from, to, { holidays = true } = {}) => {
  const fromYear = Number(from.slice(0, 4));
  const toYear = Number(to.slice(0, 4));
  const sources = [
    ...anniversaries.map((item) => ({ ...item, holiday: false, anniversary: item })),
    ...(holidays ? HOLIDAYS.map((item) => ({ ...item, kind: 'holiday', isLunar: true, expectedAmount: null, holiday: true })) : []),
  ];
  const result = [];
  sources.forEach((item) => {
    // 음력은 양력 해와 어긋날 수 있어서(음 11월 말 → 다음 해 1월) 한 해 앞부터 봐요.
    for (let year = fromYear - 1; year <= toYear; year += 1) {
      const date = item.isLunar ? lunarToSolar(year, item.month, item.day) : solarDate(year, item.month, item.day);
      if (!date || date < from || date > to) continue;
      result.push({
        key: `${item.id}-${date}`,
        id: item.id,
        name: item.name,
        kind: item.kind,
        date,
        isLunar: item.isLunar,
        month: item.month,
        day: item.day,
        expectedAmount: item.expectedAmount || null,
        holiday: item.holiday,
        anniversary: item.anniversary || null,
      });
    }
  });
  return result.sort((a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name, 'ko'));
};

const lastDateOf = (month) => {
  const [year, monthNumber] = month.split('-').map(Number);
  return `${month}-${pad(new Date(Date.UTC(year, monthNumber, 0)).getUTCDate())}`;
};
export const getMonthOccurrences = (anniversaries, month, options) => getOccurrences(anniversaries, `${month}-01`, lastDateOf(month), options);

// 날짜별 기념일 이름 묶음 { '2026-12-20': ['엄마 생신'] } (달력 표시·목록 머리말)
export const groupByDate = (occurrences) => occurrences.reduce((result, item) => {
  (result[item.date] ||= []).push(item.name);
  return result;
}, {});

// 'D-12'·'오늘'·'내일'
export const formatDaysLeft = (date, today) => {
  const days = daysBetween(today, date);
  if (days === 0) return '오늘';
  if (days === 1) return '내일';
  if (days < 0) return `${-days}일 지남`;
  return `${days}일 뒤`;
};

// 지출을 기념일과 연결하면(expense.anniversaryId) 그 지출 날짜에 가장 가까운 해의 기념일로 묶어요.
// 돌려주는 값: { [`${id}|${date}`]: 합계 }. '이번에 N원 / 작년엔 N원'에 써요.
export const getLinkedSpending = (expenses, anniversaries) => {
  const byId = Object.fromEntries(anniversaries.map((item) => [item.id, item]));
  const totals = {};
  expenses.forEach((expense) => {
    const item = expense.anniversaryId && byId[expense.anniversaryId];
    if (!item) return;
    const near = getOccurrences([item], addDays(expense.date, -200), addDays(expense.date, 200), { holidays: false });
    if (!near.length) return;
    const nearest = near.reduce((best, occurrence) => (
      Math.abs(daysBetween(expense.date, occurrence.date)) < Math.abs(daysBetween(expense.date, best.date)) ? occurrence : best
    ));
    const key = `${item.id}|${nearest.date}`;
    totals[key] = (totals[key] || 0) + expense.amount;
  });
  return totals;
};

// 한 해 전 같은 기념일 날짜(없으면 null)
export const getPreviousOccurrence = (occurrence) => {
  if (occurrence.holiday || !occurrence.anniversary) return null;
  const previous = getOccurrences([occurrence.anniversary], addDays(occurrence.date, -400), addDays(occurrence.date, -1), { holidays: false });
  return previous[previous.length - 1] || null;
};

// 지출 기록 창 제안: 고른 날짜가 기념일 7일 전 ~ 당일이면 그 기념일(가까운 순).
export const SUGGEST_DAYS_BEFORE = 7;
export const getNearbyOccurrences = (anniversaries, date, options) => getOccurrences(anniversaries, date, addDays(date, SUGGEST_DAYS_BEFORE), options);
