import Icon from '../layout/Icon.jsx';
import { categories, getCategory } from '../../constants/categories.js';
import { formatWon, formatWonApprox, formatWonShort } from '../../utils/currency.js';
import { daysBetween } from '../../utils/anniversary.js';
import { getRecordStreak, getTopVisit, getWeekComparison } from '../../utils/expenseStats.js';
import { withJosa } from '../../utils/hangul.js';
import { WEEKDAYS } from '../../utils/month.js';

// 뉴스티커 문구(DESIGN.md 3.31). 순서대로 돌고, 묶음 제목(소제목)은 전부 보는 시트와 문구 고르기에 보여요.
// name은 문구 고르기에서 보이는 이름, example은 '예시 문구로 보기'를 켰을 때만 보이는 예시 문장이에요(뉴스티커엔 안 나와요). 새 문구는 여기에 더하고 getNewsLines에서 문장을 만들어요.
export const NEWS_GROUPS = [
  { title: '비교', items: [
    { key: 'trend', name: '지난달에 쓴 돈', example: <>지난달엔 모두 <em>123만 원</em> 썼어요</> },
    { key: 'week', name: '이번 주와 지난주', example: <>이번 주 <em>18만 원</em>, 지난주보다 <em>3만 원</em> 덜 썼어요</> },
  ] },
  { title: '카테고리와 쓴 곳', items: [
    { key: 'top', name: '가장 많이 쓴 카테고리', example: <>이번 달은 <em>식비</em>에 가장 많이 썼어요</> },
    { key: 'rise', name: '지난달보다 늘어난 카테고리', example: <><em>카페·간식</em>이 지난달보다 <em>5만 원</em> 늘었어요</> },
    { key: 'fall', name: '지난달보다 아낀 카테고리', example: <><em>쇼핑</em>은 지난달보다 <em>12만 원</em> 아꼈어요</> },
    { key: 'visit', name: '자주 들른 곳', example: <>이번 달 <em>스타벅스</em>에 <em>7번</em> 들렀어요</> },
  ] },
  { title: '금액과 예상', items: [
    { key: 'daily', name: '하루에 쓰는 돈', example: <>하루에 <em>3만 2천 원</em>쯤 쓰고 있어요</> },
    { key: 'forecast', name: '이번 달 예상 지출', example: <>이대로면 이번 달 <em>98만 원</em>쯤 써요</> },
    { key: 'biggest', name: '가장 큰 지출', example: <>가장 큰 지출은 관리비 <em>21만 원</em>이에요</> },
    { key: 'allowance', name: '남은 예산으로 하루에 쓸 돈', example: <>남은 예산으로 하루 <em>4만 원</em>씩 쓸 수 있어요</> },
  ] },
  { title: '고정 지출', items: [
    { key: 'fixed', name: '나간 고정 지출', example: <>고정 지출로 <em>45만 원</em> 나갔어요</> },
    { key: 'nextFixed', name: '곧 나갈 고정 지출', example: <><em>4일 뒤</em> 관리비 <em>41만 원</em>이 나가요</> },
  ] },
  { title: '날짜와 습관', items: [
    { key: 'weekday', name: '많이 쓰는 요일', example: <><em>금요일</em>에 가장 많이 써요</> },
    { key: 'nospend', name: '한 푼도 안 쓴 날', example: <>한 푼도 안 쓴 날이 <em>9일</em>이에요</> },
    { key: 'streak', name: '연속으로 기록한 날', example: <><em>5일</em> 연속으로 기록했어요</> },
  ] },
  { title: '우리', items: [
    { key: 'share', name: '누가 얼마나 냈는지', example: <>이번 달은 내가 <em>62%</em> 냈어요</>, forTwo: true },
    { key: 'anniversary', name: '다가오는 기념일', example: <>엄마 생신이 <em>12일</em> 남았어요</> },
  ] },
];

// 문구 고르기: 끈 문구만 기기에 저장해요(새로 생긴 문구는 켜진 채로).
export const MIN_NEWS = 2;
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

const Trend = ({ result, money }) => {
  if (result.status === 'previous') return <>지난달엔 모두 <em>{money(result.amount)}</em> 썼어요</>;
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
  return <><em style={{ color }}>{label}</em>{withJosa(label, ...josa).slice(label.length)}</>;
};

// 그달에 나올 수 있는 문구: [{ key, node, detail }]. node는 뉴스티커용(만 원 단위), detail은 전부 보는 시트용(정확한 금액).
// 조건에 안 맞거나 기록이 적어 의미 없는 문구는 빠져요. 끝난 달은 지난 일로 바꿔 쓰고, 지금 이야기(이번 주·예산·예정·기념일)는 빼요.
export const getNewsLines = ({ month, monthLabel, isCurrent, today, expenses, comparison, insights, topCategory, report, nextFixed, nextAnniversary, partner }) => {
  const lines = [];
  // write(money, exact): 금액을 money로 적은 문장
  const add = (key, write) => lines.push({ key, node: write(formatWonApprox, false), detail: write(formatWon, true) });
  const period = isCurrent ? '이번 달은' : `${monthLabel}엔`;

  // 비교. 지난달 기록이 없으면 빼요('어디에 썼을까요' 제목 옆에서 한 번만 알려요).
  if (comparison.hasHistory) add('trend', (money) => <Trend result={comparison.total} money={money} />);
  const week = isCurrent && getWeekComparison(expenses, today);
  if (week) {
    add('week', (money, exact) => <>이번 주 <em>{money(week.current)}</em>, {exact ? '지난주 같은 요일까지보다' : '지난주보다'} {week.diff
      ? <><em>{money(Math.abs(week.diff))}</em> {week.diff > 0 ? '더' : '덜'} 썼어요</>
      : '똑같이 썼어요'}</>);
  }

  // 카테고리와 쓴 곳. 지난달과는 다른 화면처럼 늘 한 달 전체로 견줘요(12/23 사용자 '월별로 비교').
  // 그래서 이번 달은 '늘었어요'는 지난달 한 달을 이미 넘었을 때, '아꼈어요'는 달이 거의 끝났을 때만 말해요.
  if (topCategory) add('top', () => <>{period} <CategoryName id={topCategory.id} />에 가장 많이 썼어요</>);
  if (comparison.hasHistory) {
    const changes = categories
      .map(({ id }) => ({ id, ...comparison.diff(id) }))
      .filter((change) => change.status === 'diff' && Math.abs(change.amount) >= MIN_CHANGE)
      .sort((a, b) => b.amount - a.amount);
    const rise = changes[0];
    const fall = changes[changes.length - 1];
    if (rise?.amount > 0) add('rise', (money) => <><CategoryName id={rise.id} josa={['이', '가']} /> 지난달보다 <em>{money(rise.amount)}</em> 늘었어요</>);
    if (fall?.amount < 0 && (!isCurrent || report.daysLeft < FALL_LAST_DAYS)) add('fall', (money) => <><CategoryName id={fall.id} josa={['은', '는']} /> 지난달보다 <em>{money(-fall.amount)}</em> 아꼈어요</>);
  }
  const visit = getTopVisit(expenses, month, today);
  if (visit) add('visit', () => <>{isCurrent ? '이번 달' : period} <em>{visit.name}</em>에 <em>{visit.count}번</em> 들렀어요</>);

  // 금액과 예상
  if (insights.dailyAverage) {
    const { dailyAverage } = insights;
    const rounded = dailyAverage < 1000 ? dailyAverage : Math.round(dailyAverage / 1000) * 1000;
    add('daily', (money, exact) => <>하루에 <em>{exact ? formatWon(dailyAverage) : formatWonShort(rounded)}</em>{exact ? '' : '쯤'} {isCurrent ? '쓰고 있어요' : '썼어요'}</>);
  }
  if (insights.forecast) add('forecast', () => <>이대로면 이번 달 <em>{formatWonApprox(insights.forecast)}</em>쯤 써요</>);
  if (insights.biggest) {
    const { date, merchant, amount } = insights.biggest;
    add('biggest', (money, exact) => <>가장 큰 지출은 {exact && `${Number(date.slice(5, 7))}/${Number(date.slice(8))} `}{merchant} <em>{money(amount)}</em>이에요</>);
  }
  if (isCurrent && report.budgetDaily) add('allowance', () => <>남은 예산으로 하루 <em>{formatWonShort(report.budgetDaily)}</em>씩 쓸 수 있어요</>);

  // 고정 지출: 이미 자동 기록된 것만 더하고, 앞으로 나갈 것은 가장 가까운 하나만
  const fixedTotal = expenses.reduce((sum, expense) => sum + (expense.recurringId && expense.date.startsWith(month) ? expense.amount : 0), 0);
  if (fixedTotal) add('fixed', (money) => <>고정 지출로 <em>{money(fixedTotal)}</em> 나갔어요</>);
  if (isCurrent && nextFixed) add('nextFixed', (money) => <><em>{formatDaysUntil(today, nextFixed.date)}</em> {nextFixed.merchant} <em>{money(nextFixed.amount)}</em>이 나가요</>);

  // 날짜와 습관
  if (insights.topWeekday !== null) add('weekday', () => <><em>{insights.topWeekday === 'weekend' ? '주말' : `${WEEKDAYS[insights.topWeekday]}요일`}</em>에 가장 많이 {isCurrent ? '써요' : '썼어요'}</>);
  if (insights.noSpendDays) add('nospend', () => <>한 푼도 안 쓴 날이 <em>{insights.noSpendDays}일</em>{isCurrent ? '이에요' : '이었어요'}</>);
  const streak = isCurrent && getRecordStreak(expenses, today);
  if (streak) add('streak', () => <><em>{streak}일</em> 연속으로 기록했어요</>);

  // 우리
  if (partner && insights.share) {
    const { person, percent } = insights.share;
    add('share', () => (person === 'both'
      ? <>{period} 둘이 <em>똑같이</em> 냈어요</>
      : <>{period} {person === 'me' ? '내가' : `${partner.nickname}님이`} <em>{percent}%</em> 냈어요</>));
  }
  if (isCurrent && nextAnniversary) {
    const { name, date } = nextAnniversary;
    const days = daysBetween(today, date);
    add('anniversary', () => (days > 1
      ? <>{withJosa(name, '이', '가')} <em>{days}일</em> 남았어요</>
      : <><em>{days ? '내일은' : '오늘은'}</em> {withJosa(name, '이에요', '예요')}</>));
  }
  return lines;
};

// 문구 고르기에서 지금 안 나오는 문구의 이유 한 줄
const NOW_ONLY = ['week', 'forecast', 'allowance', 'nextFixed', 'streak', 'anniversary'];
export const getMissingReason = (key, { isCurrent, report, hasHistory }) => {
  if (!isCurrent && NOW_ONLY.includes(key)) return '이번 달에만 나와요';
  if (!hasHistory && ['trend', 'rise', 'fall'].includes(key)) return '지난달 기록이 없어요';
  switch (key) {
    case 'week': return '이번 주나 지난주 기록이 없어요';
    case 'rise': return '만 원 넘게 늘어난 카테고리가 없어요';
    case 'fall': return isCurrent && report.daysLeft >= FALL_LAST_DAYS ? `이번 달은 ${report.totalDays - FALL_LAST_DAYS + 1}일부터 나와요` : '만 원 넘게 아낀 카테고리가 없어요';
    case 'visit': return '같은 곳에 3번 들르면 나와요';
    case 'forecast': return report.daysLeft ? '아직 기록이 부족해요' : '말일엔 나오지 않아요';
    case 'allowance': return !report.budget ? '정한 예산이 없어요' : report.daysLeft ? '남은 예산이 없어요' : '말일엔 나오지 않아요';
    case 'fixed': return '나간 고정 지출이 없어요';
    case 'nextFixed': return '이번 달에 더 나갈 고정 지출이 없어요';
    case 'nospend': return report.elapsedDays < 7 ? '7일이 지나면 나와요' : '안 쓴 날이 없어요';
    case 'streak': return '이틀 연속으로 기록하면 나와요';
    case 'share': return '둘 다 기록이 쌓이면 나와요';
    case 'anniversary': return '30일 안에 다가오는 기념일이 없어요';
    default: return '아직 기록이 부족해요';
  }
};
