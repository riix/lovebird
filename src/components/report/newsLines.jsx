import Icon from '../layout/Icon.jsx';
import { SAVABLE_EXAMPLES, SAVABLE_LABEL, categories, getCategory, savableLabels } from '../../constants/categories.js';
import { formatWonApprox, formatWonShort } from '../../utils/currency.js';
import { daysBetween } from '../../utils/anniversary.js';
import { getRecordStreak, getTopVisit, getWeekComparison } from '../../utils/expenseStats.js';
import { withJosa } from '../../utils/hangul.js';
import { WEEKDAYS } from '../../utils/month.js';

// 뉴스티커 문구(DESIGN.md 3.31). 섞은 순서(newsOrder.js)로 돌고, 묶음 제목(소제목)은 뉴스티커 시트에 보여요.
// name은 시트에서 고를 때 지금 나올 수 없는 문구에 보이는 짧은 이름이에요. note는 시트에서 문구 아래에 작게 붙는 설명이에요(꼭 필요한 문구만). 새 문구는 여기에 더하고 getNewsLines에서 문장을, getMissingReason에서 안 나오는 이유를 만들어요.
export const NEWS_GROUPS = [
  { title: '비교', items: [
    { key: 'trend', name: '지난달과 비교' },
    { key: 'week', name: '지난주와 비교' },
  ] },
  { title: '카테고리와 쓴 곳', items: [
    { key: 'top', name: '가장 많이 쓴 카테고리' },
    { key: 'savable', name: SAVABLE_LABEL, note: `${withJosa(savableLabels, '을', '를')} 더한 금액이에요.` },
    { key: 'rise', name: '늘어난 카테고리' },
    { key: 'fall', name: '아낀 카테고리' },
    { key: 'visit', name: '자주 들른 곳' },
  ] },
  { title: '금액과 예상', items: [
    { key: 'daily', name: '하루 평균' },
    { key: 'forecast', name: '이번 달 예상' },
    { key: 'biggest', name: '가장 큰 지출' },
    { key: 'allowance', name: '하루에 쓸 수 있는 돈' },
  ] },
  { title: '고정 지출', items: [
    { key: 'fixed', name: '나간 고정 지출' },
    { key: 'nextFixed', name: '곧 나갈 고정 지출' },
  ] },
  { title: '날짜와 습관', items: [
    { key: 'weekday', name: '많이 쓰는 요일' },
    { key: 'nospend', name: '한 푼도 안 쓴 날' },
    { key: 'streak', name: '연속 기록' },
  ] },
  { title: '우리', items: [
    { key: 'share', name: '둘의 비중', forTwo: true },
    { key: 'anniversary', name: '다가오는 기념일' },
  ] },
];

// 끈 문구만 기기에 저장해요(새로 생긴 문구는 켜진 채로).
export const MIN_NEWS = 1;
const OFF_KEY = 'inko.tickerOff';
export const readNewsOff = () => {
  try { const saved = JSON.parse(window.localStorage.getItem(OFF_KEY)); return Array.isArray(saved) ? saved : []; } catch { return []; }
};
export const saveNewsOff = (keys) => {
  try { if (keys.length) window.localStorage.setItem(OFF_KEY, JSON.stringify(keys)); else window.localStorage.removeItem(OFF_KEY); } catch { /* 저장 못 해도 이번엔 고른 대로 보여요 */ }
};

// '3일 뒤' · '내일' · '오늘'
export const formatDaysUntil = (today, date) => {
  const days = daysBetween(today, date);
  if (days <= 0) return '오늘';
  return days === 1 ? '내일' : `${days}일 뒤`;
};

const MIN_CHANGE = 10000; // 카테고리 증감은 만 원 이상 달라졌을 때만
const FALL_LAST_DAYS = 7; // 이번 달 '아꼈어요'는 말일 전 7일부터

const Trend = ({ result }) => {
  if (result.status === 'previous') return <>지난달엔 모두 <em>{formatWonApprox(result.amount)}</em> 썼어요</>;
  if (result.status === 'same') return <>지난달과 같아요</>;
  const isUp = result.status === 'up';
  return (
    <span className={`total-trend ${isUp ? 'is-up' : 'is-down'}`}>
      <Icon name={isUp ? 'trendUp' : 'trendDown'} size={14} strokeWidth={2} />
      지난달보다 <em>{result.percent}% {isUp ? '늘었어요' : '줄었어요'}</em>
    </span>
  );
};
const CategoryName = ({ id, josa = ['', ''] }) => {
  const { label, color } = getCategory(id);
  return <><em style={{ '--category-color': color }}>{label}</em>{withJosa(label, ...josa).slice(label.length)}</>;
};

// 그달에 나올 수 있는 문구: [{ key, node }]. 금액은 만 원 단위예요.
// 조건에 안 맞거나 기록이 적어 의미 없는 문구는 빠져요. 끝난 달은 지난 일로 바꿔 쓰고, 지금 이야기(이번 주·예산·예정·기념일)는 빼요.
export const getNewsLines = ({ month, monthLabel, isCurrent, today, expenses, comparison, insights, topCategory, report, nextFixed, nextAnniversary, partner }) => {
  const lines = [];
  const add = (key, node) => lines.push({ key, node });
  const period = isCurrent ? '이번 달은' : `${monthLabel}엔`;

  // 비교. 지난달 기록이 없으면 빼요('어디에 썼을까요' 제목 옆에서 한 번만 알려요).
  if (comparison.hasHistory) add('trend', <Trend result={comparison.total} />);
  const week = isCurrent && getWeekComparison(expenses, today);
  if (week) {
    add('week', <>이번 주 <em>{formatWonApprox(week.current)}</em>, 지난주보다 {week.diff
      ? <><em>{formatWonApprox(Math.abs(week.diff))}</em> {week.diff > 0 ? '더' : '덜'} 썼어요</>
      : '똑같이 썼어요'}</>);
  }

  // 카테고리와 쓴 곳. 지난달과는 다른 화면처럼 늘 한 달 전체로 견줘요(12/23 사용자 '월별로 비교').
  // 그래서 이번 달은 '늘었어요'는 지난달 한 달을 이미 넘었을 때, '아꼈어요'는 달이 거의 끝났을 때만 말해요.
  if (topCategory) add('top', <>{period} <CategoryName id={topCategory.id} />에 가장 많이 썼어요</>);
  const savable = report.savable.amount;
  if (savable) add('savable', <><span className="news-extra">{SAVABLE_EXAMPLES} </span>{SAVABLE_LABEL}은 <em>{formatWonApprox(savable)}</em>, 전체의 <em>{Math.max(1, Math.round((savable / report.spent) * 100))}%</em>{isCurrent ? '예요' : '였어요'}</>);
  if (comparison.hasHistory) {
    const changes = categories
      .map(({ id }) => ({ id, ...comparison.diff(id) }))
      .filter((change) => change.status === 'diff' && Math.abs(change.amount) >= MIN_CHANGE)
      .sort((a, b) => b.amount - a.amount);
    const rise = changes[0];
    const fall = changes[changes.length - 1];
    if (rise?.amount > 0) add('rise', <><CategoryName id={rise.id} josa={['이', '가']} /> 지난달보다 <em>{formatWonApprox(rise.amount)}</em> 늘었어요</>);
    if (fall?.amount < 0 && (!isCurrent || report.daysLeft < FALL_LAST_DAYS)) add('fall', <><CategoryName id={fall.id} josa={['은', '는']} /> 지난달보다 <em>{formatWonApprox(-fall.amount)}</em> 아꼈어요</>);
  }
  const visit = getTopVisit(expenses, month, today);
  if (visit) add('visit', <>{isCurrent ? '이번 달' : period} <em>{visit.name}</em>에 <em>{visit.count}번</em> 들렀어요</>);

  // 금액과 예상
  if (insights.dailyAverage) {
    const { dailyAverage } = insights;
    const rounded = dailyAverage < 1000 ? dailyAverage : Math.round(dailyAverage / 1000) * 1000;
    add('daily', <>하루에 <em>{formatWonShort(rounded)}</em>쯤 {isCurrent ? '쓰고 있어요' : '썼어요'}</>);
  }
  if (insights.forecast) add('forecast', <>이대로면 이번 달 <em>{formatWonApprox(insights.forecast)}</em>쯤 써요</>);
  if (insights.biggest) {
    const { merchant, amount } = insights.biggest;
    add('biggest', <>가장 큰 지출은 {merchant} <em>{formatWonApprox(amount)}</em>이에요</>);
  }
  if (isCurrent && report.budgetDaily) add('allowance', <>남은 예산으로 하루 <em>{formatWonShort(report.budgetDaily)}</em>씩 쓸 수 있어요</>);

  // 고정 지출: 이미 자동 기록된 것만 더하고, 앞으로 나갈 것은 가장 가까운 하나만
  const fixedTotal = expenses.reduce((sum, expense) => sum + (expense.recurringId && expense.date.startsWith(month) ? expense.amount : 0), 0);
  if (fixedTotal) add('fixed', <>고정 지출로 <em>{formatWonApprox(fixedTotal)}</em> 나갔어요</>);
  if (isCurrent && nextFixed) add('nextFixed', <><em>{formatDaysUntil(today, nextFixed.date)}</em> {nextFixed.merchant} <em>{formatWonApprox(nextFixed.amount)}</em>이 나가요</>);

  // 날짜와 습관
  if (insights.topWeekday !== null) add('weekday', <><em>{insights.topWeekday === 'weekend' ? '주말' : `${WEEKDAYS[insights.topWeekday]}요일`}</em>에 가장 많이 {isCurrent ? '써요' : '썼어요'}</>);
  if (insights.noSpendDays) add('nospend', <>한 푼도 안 쓴 날이 <em>{insights.noSpendDays}일</em>{isCurrent ? '이에요' : '이었어요'}</>);
  const streak = isCurrent && getRecordStreak(expenses, today);
  if (streak) add('streak', <><em>{streak}일</em> 연속으로 기록했어요</>);

  // 우리
  if (partner && insights.share) {
    const { person, percent } = insights.share;
    add('share', (person === 'both'
      ? <>{period} 둘이 <em>똑같이</em> 냈어요</>
      : <>{period} {person === 'me' ? '내가' : `${partner.nickname}님이`} <em>{percent}%</em> 냈어요</>));
  }
  if (isCurrent && nextAnniversary) {
    const { name, date } = nextAnniversary;
    const days = daysBetween(today, date);
    add('anniversary', (days > 1
      ? <>{withJosa(name, '이', '가')} <em>{days}일</em> 남았어요</>
      : <><em>{days ? '내일은' : '오늘은'}</em> {withJosa(name, '이에요', '예요')}</>));
  }
  return lines;
};

// 지금 나올 수 없는 문구가 왜 안 나오는지(시트에서 고를 때). getNewsLines와 같은 값을 받고, 조건이 바뀌면 여기도 함께 고쳐요.
const NOW_ONLY = ['week', 'forecast', 'allowance', 'nextFixed', 'streak', 'anniversary'];
export const getMissingReason = (key, { isCurrent, comparison, topCategory, report }) => {
  if (!isCurrent && NOW_ONLY.includes(key)) return '이번 달에만 나와요';
  const isLastDay = report.daysLeft === 0;
  const few = isCurrent ? '기록이 더 쌓이면 나와요' : '기록이 적어요';
  switch (key) {
    case 'trend': return '지난달 기록이 없어요';
    case 'week': return '이번 주나 지난주 기록이 없어요';
    case 'top': return '기록이 없어요';
    case 'savable': return topCategory ? `${SAVABLE_LABEL}이 없어요` : '기록이 없어요';
    case 'rise': return comparison.hasHistory ? '만 원 이상 늘어난 카테고리가 없어요' : '지난달 기록이 없어요';
    case 'fall':
      if (!comparison.hasHistory) return '지난달 기록이 없어요';
      return isCurrent && report.daysLeft >= FALL_LAST_DAYS ? `${report.totalDays - FALL_LAST_DAYS + 1}일부터 나와요` : '만 원 이상 아낀 카테고리가 없어요';
    case 'visit': return '3번 이상 들른 곳이 없어요';
    case 'forecast': return isLastDay ? '말일에는 나오지 않아요' : few;
    case 'allowance':
      if (!report.budget) return report.budgetPartial ? '두 사람 모두 예산을 정하면 나와요' : '정한 예산이 없어요';
      return isLastDay ? '말일에는 나오지 않아요' : '남은 예산이 없어요';
    case 'fixed': return '나간 고정 지출이 없어요';
    case 'nextFixed': return '남은 고정 지출이 없어요';
    case 'nospend':
      if (!topCategory) return '기록이 없어요';
      return isCurrent && report.elapsedDays < 7 ? '7일부터 나와요' : '안 쓴 날이 없어요';
    case 'streak': return '이틀 연속으로 기록하면 나와요';
    case 'share': return '둘 다 기록해야 나와요';
    case 'anniversary': return '다가오는 기념일이 없어요';
    default: return few; // daily, biggest, weekday
  }
};
