import { isSavableCategory } from '../constants/categories.js';
import { shiftMonth } from './month.js';

export const getExpenseStats = (expenses, month) => {
  const currentMonth = expenses.filter((expense) => expense.date.startsWith(month));
  const total = currentMonth.reduce((sum, expense) => sum + expense.amount, 0);
  const people = currentMonth.reduce((result, expense) => {
    result[expense.person] = (result[expense.person] || 0) + expense.amount;
    return result;
  }, {});
  const categories = currentMonth.reduce((result, expense) => {
    result[expense.category] = (result[expense.category] || 0) + expense.amount;
    return result;
  }, {});

  return { total, people, categories, expenses: currentMonth };
};

const pad = (value) => String(value).padStart(2, '0');
const daysInMonth = (month) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)), 0)).getUTCDate();

// 최신순(같은 날이면 기록한 시각이 늦은 것 먼저)
export const byNewest = (a, b) => `${b.date} ${b.createdAt || b.time}`.localeCompare(`${a.date} ${a.createdAt || a.time}`);

// 같은 곳(메모)인지 견주는 값: 띄어쓰기와 대소문자는 무시해요. '자주 쓴 곳'·'N번째'·뉴스티커가 함께 써요.
const getPlaceKey = (memo) => (memo || '').replace(/\s+/g, '').toLowerCase();

// 같은 달에 같은 곳에서 몇 번째 쓴 돈인지 { 지출 id: 2, ... }. 두 사람 기록을 합쳐 날짜순으로 세요(DESIGN.md 3.6).
// 첫 번째는 넣지 않아요. 고정 지출과 경조사, 메모가 없는(카테고리 이름과 같은) 지출은 세지 않아요.
export const getVisitCounts = (expenses) => {
  const places = {};
  expenses.forEach((expense) => {
    const key = getPlaceKey(expense.memo);
    if (!key || expense.recurringId || expense.gift || expense.memo === expense.categoryLabel) return;
    (places[`${expense.date.slice(0, 7)} ${key}`] ||= []).push(expense);
  });
  const counts = {};
  Object.values(places).filter((rows) => rows.length > 1).forEach((rows) => {
    // 목록과 같은 순서(최신순)로 놓고 뒤에서부터 세요.
    rows.sort(byNewest).forEach((expense, index) => { if (index < rows.length - 1) counts[expense.id] = rows.length - index; });
  });
  return counts;
};

// 날짜별 묶음 { 'YYYY-MM-DD': [지출, ...] } (넣은 순서 유지)
export const groupExpensesByDate = (list) => list.reduce((result, expense) => {
  (result[expense.date] ||= []).push(expense);
  return result;
}, {});

// 아낄 수 있는 지출(DESIGN.md 3.34)의 그 달 합계. 매달 반복으로 기록된 것은 이미 정해진 돈이라 빼요.
export const getSavableTotal = (expenses, month) => expenses
  .reduce((sum, expense) => sum + (expense.date.startsWith(month) && !expense.recurringId && isSavableCategory(expense.category) ? expense.amount : 0), 0);

// 날짜별 합계와 그날 기록한 사람(달력 날짜 아래 금액·사람 점)
export const getDayTotals = (list) => {
  const dayTotals = {};
  const dayPeople = {};
  const dayHighlights = {};
  list.forEach((expense) => {
    dayTotals[expense.date] = (dayTotals[expense.date] || 0) + expense.amount;
    (dayPeople[expense.date] ||= {})[expense.person] = true;
    if (expense.highlighted) dayHighlights[expense.date] = true;
  });
  return { dayTotals, dayPeople, dayHighlights };
};

// 변화율 상태: 지난 값이 없으면 비교 불가
const trendOf = (now, before) => {
  const percent = Math.round(((now - before) / before) * 100);
  if (percent === 0) return { status: 'same', percent: 0 };
  return { status: percent > 0 ? 'up' : 'down', percent: Math.abs(percent) };
};
const sumByCategory = (expenses, month) => expenses
  .filter((expense) => expense.date.startsWith(month))
  .reduce((result, expense) => {
    result[expense.category] = (result[expense.category] || 0) + expense.amount;
    result.$total += expense.amount;
    return result;
  }, { $total: 0 });

// 지난달 비교는 늘 한 달 전체(1일~말일)가 기준이에요(12/23 사용자 '월별로 비교').
// 이번 달은 아직 안 끝나서 증감 대신 지난달 한 달 금액을 알려 주고(status 'previous'),
// 끝난 달은 그 달 전체를 그 전 달 전체와 비교해요.
const compareMonths = (now, before, isCurrent) => (isCurrent ? { status: 'previous', amount: before } : trendOf(now, before));
export const getCategoryComparison = (expenses, month, today = new Date()) => {
  const isCurrent = month === `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
  const current = sumByCategory(expenses, month);
  const previous = sumByCategory(expenses, shiftMonth(month, -1));

  const compare = (categoryId) => {
    if (!previous.$total) return { status: 'no-history' };
    const before = previous[categoryId] || 0;
    if (!before) return { status: 'new' };
    return compareMonths(current[categoryId] || 0, before, isCurrent);
  };
  // '지난달과 비교'를 켰을 때: 지난달 한 달보다 얼마나 더·덜 썼는지(before는 지난달 금액, amount는 차이, 0이면 같음). 지난달 기록이 없으면 'new'.
  const diff = (categoryId) => {
    const before = previous[categoryId] || 0;
    if (!before) return { status: 'new' };
    const amount = (current[categoryId] || 0) - before;
    return { status: 'diff', before, amount, percent: Math.round((Math.abs(amount) / before) * 100) };
  };
  const total = previous.$total ? compareMonths(current.$total, previous.$total, isCurrent) : { status: 'no-history' };

  return { compare, diff, total, hasHistory: previous.$total > 0, previousAmount: (categoryId) => previous[categoryId] || 0 };
};

// 그 사람이 그 날짜(YYYY-MM-DD)에 쓴 돈 합계
export const getPersonDayTotal = (expenses, person, date) => expenses
  .reduce((sum, expense) => sum + (expense.person === person && expense.date === date ? expense.amount : 0), 0);

// 사람별 마지막 기록 후 지난 날 수(오늘 기록했으면 0). 기록한 시각(createdAt) 기준이고, 없으면 지출 날짜로 봐요.
// 월 이동과 무관하게 오늘 기준이에요. 기록이 하나도 없으면 null.
const toLocalDay = (value) => {
  const date = new Date(value);
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
};
export const getDaysSinceLastRecord = (expenses, person, today = new Date()) => {
  const times = expenses
    .filter((expense) => expense.person === person)
    .map((expense) => (expense.createdAt ? toLocalDay(expense.createdAt) : Date.parse(`${expense.date}T00:00:00Z`)));
  if (!times.length) return null;
  return Math.max(0, Math.round((toLocalDay(today) - Math.max(...times)) / 86400000));
};

// 총액 아래 회전 문구에 쓰는 이번 달 요약. 기록이 적어 의미 없는 값은 null로 두어 건너뛰게 해요.
// 이번 달이면 1일~오늘까지, 지난달이면 그 달 전체를 기준으로 봐요.
const WEEKEND = [0, 6];
export const getMonthInsights = (expenses, month, today = new Date()) => {
  const todayMonth = `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
  const isCurrent = month === todayMonth;
  const totalDays = daysInMonth(month);
  const elapsedDays = isCurrent ? today.getDate() : totalDays;
  const rows = expenses.filter((expense) => expense.date.startsWith(month) && expense.date <= `${month}-${pad(elapsedDays)}`);
  const total = rows.reduce((sum, expense) => sum + expense.amount, 0);
  const result = { isCurrent, dailyAverage: null, forecast: null, biggest: null, noSpendDays: null, share: null, topWeekday: null };
  if (!rows.length || !total) return result;

  // 하루 평균: 기록 3건 이상, 3일 이상 지났을 때
  if (rows.length >= 3 && elapsedDays >= 3) result.dailyAverage = Math.round(total / elapsedDays);

  // 이번 달 예상: 이번 달만, 5일 이상 지나고 기록 3건 이상, 말일 전까지
  if (isCurrent && rows.length >= 3 && elapsedDays >= 5 && elapsedDays < totalDays) {
    result.forecast = Math.round((total / elapsedDays) * totalDays);
  }

  // 가장 큰 지출: 기록 2건 이상(같은 금액이면 먼저 쓴 날)
  if (rows.length >= 2) {
    result.biggest = rows.reduce((best, expense) => (
      expense.amount > best.amount || (expense.amount === best.amount && expense.date < best.date) ? expense : best
    ));
  }

  // 지출 없는 날: 7일 이상 지났고 하루 이상 있을 때
  const spentDays = new Set(rows.map((expense) => expense.date));
  const noSpend = elapsedDays - spentDays.size;
  if (elapsedDays >= 7 && noSpend > 0) result.noSpendDays = noSpend;

  // 둘의 비중: 기록 3건 이상, 둘 다 기록이 있을 때(혼자 쓰는 가계부면 화면에서 뺌)
  const mine = rows.filter((expense) => expense.person === 'me').reduce((sum, expense) => sum + expense.amount, 0);
  const theirs = total - mine;
  if (rows.length >= 3 && mine && theirs) {
    const minePercent = Math.round((mine / total) * 100);
    result.share = minePercent === 50 ? { person: 'both', percent: 50 }
      : minePercent > 50 ? { person: 'me', percent: minePercent } : { person: 'partner', percent: 100 - minePercent };
  }

  // 많이 쓰는 요일: 기록 5건 이상, 3가지 이상 요일에 걸쳐 있을 때. 토·일이 1·2위면 '주말'.
  const byWeekday = Array(7).fill(0);
  rows.forEach((expense) => { byWeekday[new Date(`${expense.date}T00:00:00Z`).getUTCDay()] += expense.amount; });
  if (rows.length >= 5 && byWeekday.filter(Boolean).length >= 3) {
    const ranked = byWeekday.map((amount, day) => ({ amount, day })).sort((a, b) => b.amount - a.amount);
    const topTwo = [ranked[0].day, ranked[1].day];
    result.topWeekday = topTwo.every((day) => WEEKEND.includes(day)) ? 'weekend' : ranked[0].day;
  }

  return result;
};

// 카테고리 상세 시트: month까지 span달(1·3·6) 동안 한 카테고리의 합계·건수·달별 합계(막대용 6달)·메모별 묶음.
export const getCategoryDetail = (expenses, categoryId, month, span = 1, label = '') => {
  const from = shiftMonth(month, -(span - 1));
  const rows = expenses
    .filter((expense) => expense.category === categoryId && expense.date.slice(0, 7) >= from && expense.date.slice(0, 7) <= month)
    .sort(byNewest);
  const total = rows.reduce((sum, expense) => sum + expense.amount, 0);
  const monthAmount = (value) => expenses
    .filter((expense) => expense.category === categoryId && expense.date.startsWith(value))
    .reduce((sum, expense) => sum + expense.amount, 0);
  const bars = Array.from({ length: 6 }, (_, index) => {
    const value = shiftMonth(month, index - 5);
    // before: 바로 앞 달 금액(막대 툴팁의 '11월보다')
    return { month: value, amount: monthAmount(value), before: monthAmount(shiftMonth(value, -1)), inPeriod: value >= from };
  });
  // 메모가 카테고리 이름과 다른 것만 같은 메모끼리 묶어요(공백·대소문자 무시). 금액 큰 순.
  const groups = Object.values(rows.reduce((result, expense) => {
    const name = (expense.merchant || '').trim();
    if (!name || name === label) return result;
    const key = getPlaceKey(name);
    const group = (result[key] ||= { name, count: 0, amount: 0 });
    group.count += 1;
    group.amount += expense.amount;
    return result;
  }, {})).sort((a, b) => b.amount - a.amount || b.count - a.count);
  return { rows, total, count: rows.length, from, bars, groups };
};

// ── 뉴스티커(DESIGN.md 3.31)에만 쓰는 요약 ──
const shiftDate = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

// 이번 주(일요일~오늘)와 지난주 같은 요일까지. 주중에 지난주 한 주 전체와 견주면 늘 덜 쓴 것처럼 보여서 같은 요일까지만 봐요.
export const getWeekComparison = (expenses, today) => {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const start = shiftDate(today, -weekday);
  const sumBetween = (from, to) => expenses.reduce((sum, expense) => sum + (expense.date >= from && expense.date <= to ? expense.amount : 0), 0);
  const current = sumBetween(start, today);
  const previous = sumBetween(shiftDate(start, -7), shiftDate(today, -7));
  return current && previous ? { current, previous, diff: current - previous } : null;
};

// 자주 들른 곳: 같은 메모(공백·대소문자 무시)로 3번 넘게 적은 곳 중 가장 많은 것. 자동 기록, 가게에 '들르는' 게 아닌 카테고리,
// 가게 이름이 아닌 흔한 메모(점심·커피 등)는 빼요.
const MIN_VISITS = 3;
const NOT_VISITED = ['transport', 'housing', 'finance', 'giving'];
const NOT_PLACE = /^(아침|점심|저녁|야식|브런치|밥|식사|외식|회식|간식|커피|카페|음료|디저트|빵|술|맥주|치킨|피자|배달|배달음식|포장|도시락|장보기|장|마트|편의점|시장|식비|반찬|과일|고기|생필품|택배|쇼핑|옷|신발|양말|화장품|선물|용돈|생활비|약|약값|병원비|진료비|학원비|교재|책|영화|운동|여행|숙소|구독|기타)$/;
export const getTopVisit = (expenses, month, today) => {
  const places = {};
  expenses.forEach((expense) => {
    if (!expense.date.startsWith(month) || expense.date > today || expense.recurringId || NOT_VISITED.includes(expense.category)) return;
    const name = expense.memo || '';
    const key = getPlaceKey(name);
    if (!key || NOT_PLACE.test(key) || name === expense.categoryLabel) return;
    (places[key] ||= { name, count: 0 }).count += 1;
  });
  const [top] = Object.values(places).sort((a, b) => b.count - a.count);
  return top && top.count >= MIN_VISITS ? top : null;
};

// 연속으로 기록한 날 수(둘 중 한 명이라도 직접 적은 날, 기록한 시각 기준). 오늘 아직 안 적었으면 어제까지. 이틀 미만이면 null.
export const getRecordStreak = (expenses, today) => {
  const days = new Set(expenses.filter((expense) => expense.createdAt && !expense.recurringId).map((expense) => new Date(toLocalDay(expense.createdAt)).toISOString().slice(0, 10)));
  let day = days.has(today) ? today : shiftDate(today, -1);
  let count = 0;
  while (days.has(day)) { count += 1; day = shiftDate(day, -1); }
  return count >= 2 ? count : null;
};
