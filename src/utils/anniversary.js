import KoreanLunarCalendar from 'korean-lunar-calendar';
import { lastDayOf } from './month.js';

// 가족 기념일(DESIGN.md 3.18). 매년 반복되고, 음력이면 해마다 양력으로 바꿔요(윤달은 평달 기준).
// 매년 챙기는 날(설날·어버이날·크리스마스 등)은 등록하지 않아도 보여줘요(설정에서 한꺼번에 끌 수 있음, 기기마다 저장).

export const ANNIVERSARY_KINDS = [
  { id: 'birthday', label: '생일' },
  { id: 'wedding', label: '결혼기념일' },
  { id: 'memorial', label: '제사' },
  { id: 'other', label: '기타' },
];
export const ANNIVERSARY_NAME_MAX_LENGTH = 12;
export const START_YEAR_MIN = 1900;

// 매년 챙기는 날: 한 해에 오는 순서. kind는 아이콘을 정해요(AnniversaryMark).
export const HOLIDAYS = [
  { id: 'holiday-seollal', name: '설날', kind: 'holiday-lunar', month: 1, day: 1, isLunar: true },
  { id: 'holiday-valentine', name: '밸런타인데이', kind: 'holiday-couple', month: 2, day: 14, isLunar: false },
  { id: 'holiday-white', name: '화이트데이', kind: 'holiday-couple', month: 3, day: 14, isLunar: false },
  { id: 'holiday-children', name: '어린이날', kind: 'holiday', month: 5, day: 5, isLunar: false },
  { id: 'holiday-parents', name: '어버이날', kind: 'holiday', month: 5, day: 8, isLunar: false },
  { id: 'holiday-teachers', name: '스승의 날', kind: 'holiday', month: 5, day: 15, isLunar: false },
  { id: 'holiday-spouses', name: '부부의 날', kind: 'holiday-couple', month: 5, day: 21, isLunar: false },
  { id: 'holiday-chuseok', name: '추석', kind: 'holiday-lunar', month: 8, day: 15, isLunar: true },
  { id: 'holiday-halloween', name: '핼러윈', kind: 'holiday', month: 10, day: 31, isLunar: false },
  { id: 'holiday-pepero', name: '빼빼로데이', kind: 'holiday-couple', month: 11, day: 11, isLunar: false },
  { id: 'holiday-christmas', name: '크리스마스', kind: 'holiday', month: 12, day: 25, isLunar: false },
];

// 예전 '설날·추석도 함께 보기' 스위치와 같은 값이라 그때 켜고 끈 그대로 이어져요.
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

// 연도를 적은 기념일이면 '2016년 12월 27일'
export const formatAnniversaryDate = ({ startYear, month, day, isLunar }) => `${isLunar ? '음력 ' : ''}${startYear ? `${startYear}년 ` : ''}${month}월 ${day}일`;
// 'YYYY-MM-DD' → '4월 2일'
export const formatMonthDay = (date) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;
// 'YYYY-MM-DD' → '4/2'
export const formatSlashDay = (date) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;
export const formatLunarShort = ({ month, day }) => `음 ${month}.${day}`;

// from~to(YYYY-MM-DD, 포함) 사이에 돌아오는 가족 기념일과 매년 챙기는 날(holiday: true). 날짜순, 같은 날이면 가족 기념일 먼저.
// cycleYear는 그 기념일이 속한 해예요(음력이면 음력 해라서 양력 날짜의 연도와 다를 수 있어요).
// 항목: { key, id, name, kind, date, cycleYear, isLunar, month, day, expectedAmount, holiday, anniversary }
export const getOccurrences = (anniversaries, from, to, { holidays = true } = {}) => {
  const fromYear = Number(from.slice(0, 4));
  const toYear = Number(to.slice(0, 4));
  const sources = [
    ...anniversaries.map((item) => ({ ...item, holiday: false, anniversary: item })),
    ...(holidays ? HOLIDAYS.map((item) => ({ ...item, expectedAmount: null, holiday: true })) : []),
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
        cycleYear: year,
        isLunar: item.isLunar,
        month: item.month,
        day: item.day,
        expectedAmount: item.expectedAmount || null,
        holiday: item.holiday,
        anniversary: item.anniversary || null,
      });
    }
  });
  return result.sort((a, b) => a.date.localeCompare(b.date) || a.holiday - b.holiday || a.name.localeCompare(b.name, 'ko'));
};

// 매년 챙기는 날마다 오늘부터 다음에 오는 날짜 하나씩, 1월부터 월일 순서(설정 목록). 설날·추석은 해마다 양력 날짜가 달라요.
export const getNextHolidays = (today) => {
  const next = new Map();
  getOccurrences([], today, addDays(today, 400)).forEach((item) => { if (!next.has(item.id)) next.set(item.id, item); });
  return [...next.values()].sort((a, b) => a.date.slice(5).localeCompare(b.date.slice(5)));
};

export const getMonthOccurrences = (anniversaries, month, options) => getOccurrences(anniversaries, `${month}-01`, lastDayOf(month), options);

// 날짜별 기념일 묶음 { '2026-12-20': [{ name: '엄마 생신', holiday: false }] } (달력 표시·목록 머리말)
export const groupByDate = (occurrences) => occurrences.reduce((result, item) => {
  (result[item.date] ||= []).push({ name: item.name, holiday: item.holiday });
  return result;
}, {});

// 디데이: 'D-12'·'오늘'·'D+3'
export const formatDday = (date, today) => {
  const days = daysBetween(today, date);
  if (days === 0) return '오늘';
  return days > 0 ? `D-${days}` : `D+${-days}`;
};

// 시작한 날의 양력 날짜(연도를 적은 기념일만, 아니면 null)
export const getStartDate = ({ startYear, month, day, isLunar }) => {
  if (!startYear) return null;
  return isLunar ? lunarToSolar(startYear, month, day) : solarDate(startYear, month, day);
};

// 이번이 몇 번째인지: '70번째 생신'(이름에 생신이 없으면 생일)·'10주년'·'5주기'. 연도가 없거나 첫해면 null.
export const formatCount = ({ anniversary, name, kind, cycleYear }) => {
  const count = anniversary?.startYear ? cycleYear - anniversary.startYear : 0;
  if (count < 1) return null;
  if (kind === 'birthday') return `${count}번째 ${name.includes('생신') ? '생신' : '생일'}`;
  return `${count}${kind === 'memorial' ? '주기' : '주년'}`;
};

// 결혼기념일은 결혼한 날을 1일로 세서 '함께한 지 3,641일'. 다른 종류나 연도가 없으면 null.
export const formatDaysTogether = ({ anniversary, kind }, today) => {
  const start = kind === 'wedding' && anniversary ? getStartDate(anniversary) : null;
  return start && start <= today ? `함께한 지 ${(daysBetween(start, today) + 1).toLocaleString('ko-KR')}일` : null;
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
