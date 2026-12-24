import { categories } from '../constants/categories.js';
import { parseImportMemo } from './expenseImport.js';

// 붙여넣은 글에서 지출 찾기(DESIGN.md 3.33). 카드 승인 문자·알림과 앱에서 꾹 눌러 복사한 지출 한 줄만 기기 안에서 읽고, 다른 글('점심 9,000원' 같은 메모도)은 무시해요(12/25 사용자).
// 새 문자 형식은 여기 규칙에 더해요. 돌려주는 값: [{ id, date, amount, memo, category, installment, problem, why }]

const MAX_AMOUNT = 999999999;
const MAX_ITEMS = 50;
export const MAX_LENGTH = 5000;

const pad = (value) => String(value).padStart(2, '0');
const squash = (value) => String(value || '').replace(/\s+/g, '').toLowerCase();

// 쓴 돈이 아닌 금액(누적·잔액·한도 등)은 먼저 지워요.
const NOT_SPENT = /(누적|잔액|한도|잔여|포인트|적립|할인|이용\s*가능)[^\d\n]{0,8}[\d,]+\s*(원|P|점)?/gi;
const WON = /(?:(\d+(?:\.\d+)?)\s*만\s*(?:(\d)\s*천)?\s*원?|(\d)\s*천\s*원|(\d{1,3}(?:,\d{3})+|\d+)\s*원|₩\s*(\d{1,3}(?:,\d{3})+|\d+)|(?<![\d,*-])(\d{1,3}(?:,\d{3})+)(?![\d,*-]))/g;
const FOREIGN = /(USD|EUR|JPY|CNY|GBP|US\$|\$|€|¥)\s*[\d,.]+|[\d,.]+\s*(USD|EUR|JPY|CNY|GBP|달러|유로|엔|위안)(?![가-힣])/i;
// 카드 문자인지: 돈이 나갔다는 말이 있어야 해요. '사용'·'이용'은 카드 이름과 함께일 때만, 입금은 까닭을 알려 주려고 잔액과 함께일 때만.
const PAID = /승인|출금|일시불|결제/;
const CARD_USED = /(카드|체크|뱅크|페이)[\s\S]*(사용|이용)/;
const DEPOSIT = /입금[\s\S]*잔액/;
// 돈 이야기지만 쓴 것이 아닌 글: 인증번호, 카드값 청구·결제 예정 안내
const NOTICE = /인증\s*번호|결제일(?!시)|(결제|출금|이체)\s*예정|청구\s*(서|금액|요금)|명세서/;
const isCardMessage = (text) => !NOTICE.test(text) && (PAID.test(text) || CARD_USED.test(text) || DEPOSIT.test(text));
const KEYWORD = /체크\s*카드\s*출금|(?:해외\s*)?승인\s*(?:취소|거절|불가)?|출금|결제(?:가|를)?\s*(?:완료|되었|됐|했|하였)?(?:습니다|어요)?/;
const TIME = /(오전|오후)?\s*\d{1,2}:\d{2}(:\d{2})?/g;

// 앱에서 꾹 눌러 복사한 한 줄(ExpenseDayList의 getCopyLine): '12.24 외식 65,830원', 나갈 예정이면 끝에 ' (나갈 예정)'. 띄어쓰기까지 똑같을 때만 읽어요. 예전에 복사한 '12/24 외식 65,830원'도 읽어요.
const COPIED = /^(\d{1,2})[./](\d{1,2}) (\S(?:.*\S)?) (\d{1,3}(?:,\d{3})*)원( \(나갈 예정\))?$/;
const isCopied = (line) => {
  const [, month, day] = (line.match(COPIED) || []).map(Number);
  return isRealDate(2024, month, day) && !/\d:\d{2}|\*/.test(line); // 시각이나 가린 이름이 있으면 카드 문자
};

const readAmounts = (text) => [...text.matchAll(WON)].map((match) => {
  const [, man, manCheon, cheon, won, sign, comma] = match;
  if (man) return Math.round(Number(man) * 10000) + Number(manCheon || 0) * 1000;
  if (cheon) return Number(cheon) * 1000;
  return Number((won || sign || comma).replace(/,/g, ''));
});

const isRealDate = (year, month, day) => month >= 1 && month <= 12 && day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate();
const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);

const DATES = [
  /(20\d{2})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})일?/,
  /(?<![\d*/.-])(\d{1,2})\s*[/-]\s*(\d{1,2})(?![\d*/-])/,
  /(\d{1,2})\s*월\s*(\d{1,2})\s*일/,
  /(?<![\d*.])(\d{1,2})\.(\d{1,2})\.?(?=\s|\(|$)/,
];
const RELATIVE = [[/(?<![가-힣])오늘(?![가-힣])/, 0], [/(?<![가-힣])어제(?![가-힣])/, -1], [/(?<![가-힣])(그제|그저께)(?![가-힣])/, -2]];

// 연도가 없으면 올해. 카드 문자는 지난 일이라, 오늘보다 뒤면 작년으로 봐요(1월에 받은 12월 문자).
const readDate = (text, today) => {
  for (const pattern of DATES) {
    const match = text.match(pattern);
    if (match) {
      const parts = match.slice(1).map(Number);
      const hasYear = parts.length === 3;
      const [month, day] = hasYear ? parts.slice(1) : parts;
      let year = hasYear ? parts[0] : Number(today.slice(0, 4));
      if (isRealDate(year, month, day) || isRealDate(year - 1, month, day)) {
        if (!hasYear && `${year}-${pad(month)}-${pad(day)}` > today) year -= 1;
        if (isRealDate(year, month, day)) return { date: `${year}-${pad(month)}-${pad(day)}`, found: match[0] };
      }
    }
  }
  const relative = RELATIVE.find(([pattern]) => pattern.test(text));
  if (relative) return { date: addDays(today, relative[1]), found: text.match(relative[0])[0] };
  return { date: '', found: '' };
};

// 쓴 곳만 남기기: 금액·날짜·시각·이름·할부 같은 것을 지워요.
const strip = (line, found) => (found ? line.split(found).join(' ') : line)
  .replace(/\[[^\]]{0,20}\]|\((월|화|수|목|금|토|일)\)/g, ' ')
  .replace(/\(주\)|㈜|주식회사|\(유\)|유한회사/g, ' ')
  .replace(WON, ' ')
  .replace(FOREIGN, ' ')
  .replace(/한도\s*초과|잔액\s*부족/g, ' ')
  .replace(TIME, ' ')
  .replace(/[가-힣]\*+[가-힣]*\s*님?/g, ' ')
  .replace(/(^|\s)[가-힣]{2,4}\s*님(?=[\s,]|$)/g, ' ')
  .replace(/일시불|\d+\s*개월(\s*할부)?|할부/g, ' ')
  .replace(/\d*\*+\d*|\d{3,}-\d{2,}-\d+/g, ' ');
const tidy = (text) => text.replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,.:·/|()-]+|[\s,.:·/|(-]+$/g, '').trim();
const hasName = (text) => /[가-힣a-z]/i.test(text);
const CARD_NAME = /^\S*\s*(카드|뱅크|은행|페이)\s*[(\d)]*(\s*[A-Z])?$/i;

const readPlace = (block, found) => {
  const lines = block.split('\n').map((line) => strip(line, found));
  // '승인'이 없는 줄에 쓴 곳이 따로 있으면 그 줄, 한 줄에 다 있으면 '승인' 뒤, 그것도 없으면 앞.
  const alone = lines.filter((line) => !KEYWORD.test(line)).map(tidy).filter((line) => hasName(line) && !CARD_NAME.test(line));
  if (alone.length) return alone[alone.length - 1];
  const line = lines.find((item) => KEYWORD.test(item)) || '';
  const [before, ...after] = line.split(KEYWORD);
  const behind = tidy(after.join(' '));
  if (hasName(behind)) return behind;
  const front = tidy(before.replace(/^\s*\S*(카드|은행|뱅크|페이)\s*(\(\d*\)|\d+)?/, ' '));
  return hasName(front) && !CARD_NAME.test(front) ? front : '';
};

// 앞의 카드 번호와 뒤의 '에서'·'사용'을 빼고, 카드사에 등록된 이름은 평소 부르는 이름으로
const cleanPlace = (place) => tidy(place
  .replace(/^\S*(카드|체크|은행|뱅크)\s*(\(\d*\)|\d+)\s*/, '')
  .replace(/(에서|\s(사용|이용))$/, '')
  .replace(/^(다이소)\s*아성(산업|다이소)?|^아성다이소/, '다이소'));

// 처음 가는 곳은 이름으로 카테고리를 짐작해요. 위에서부터 먼저 맞는 것.
const GUESSES = [
  ['mart', /다이소|이마트|홈플러스|롯데마트|코스트코|트레이더스|하나로|씨유|\bCU\b|GS25|지에스25|세븐일레븐|미니스톱|편의점|마트|슈퍼|장보기|노브랜드/i],
  ['cafe', /스타벅스|투썸|이디야|메가엠?지?씨?커피|컴포즈|빽다방|커피|카페|베이커리|파리바게뜨|뚜레쥬르|던킨|배스킨|공차|설빙|간식|디저트|아이스크림/i],
  ['transport', /택시|카카오\s?T|티머니|버스|지하철|철도|코레일|KTX|SRT|주유|GS칼텍스|에쓰오일|S-?OIL|SK에너지|오일뱅크|주차|하이패스|톨게이트|도로공사|쏘카|정비|세차/i],
  ['health', /약국|병원|의원|치과|한의원|안과|피부과|올리브영|미용|헤어|네일|헬스|필라테스|요가|짐\b/i],
  ['leisure', /CGV|씨지브이|롯데시네마|메가박스|영화|넷플릭스|유튜브|티빙|멜론|호텔|리조트|펜션|야놀자|여기어때|항공|노래|볼링|골프|여행/i],
  ['housing', /관리비|월세|전기|한국전력|한전|가스|수도|SKT|KT\b|LG유플러스|통신|인터넷/i],
  ['education', /학원|교보문고|영풍문고|알라딘|예스24|YES24|서점|교재|학교|유치원|어린이집/i],
  ['finance', /보험|화재|생명|세금|국세|지방세|이자|수수료/i],
  ['giving', /기부|후원|축의|부의|조의|헌금|성당|교회/i],
  ['shopping', /쿠팡|네이버페이|11번가|G마켓|지마켓|옥션|무신사|SSG|백화점|아울렛|유니클로|자라|이케아|마켓컬리|쇼핑/i],
  ['food', /식당|김밥|국밥|분식|치킨|피자|버거|맥도날드|롯데리아|맘스터치|서브웨이|배달의?민족|배민|요기요|쿠팡이츠|우아한형제들|아침|점심|저녁|야식|외식|회식|고기|횟집|초밥|스시|반점|포차|족발|떡볶이|칼국수|냉면/i],
];

// 카테고리: 같은 곳에 전에 쓴 기록(가장 최근) → 이름이 이어지는 곳('스타벅스'와 '스타벅스강남점') → 이름으로 짐작 → 기타
const makeCategoryGuess = (history) => {
  const known = new Map();
  [...history].sort((a, b) => b.date.localeCompare(a.date)).forEach((item) => {
    const key = squash(item.memo);
    if (key.length >= 2 && !known.has(key)) known.set(key, item.category);
  });
  const labels = new Map(categories.map((item) => [squash(item.label), item.id]));
  return (place) => {
    const key = squash(place);
    if (known.has(key)) return known.get(key);
    if (labels.has(key)) return labels.get(key);
    const near = [...known.keys()].filter((name) => name.length >= 3 && key.startsWith(name)).sort((a, b) => b.length - a.length)[0];
    // 쿠팡이츠처럼 다른 이름에 묻히는 것만 먼저 골라요.
    if (/쿠팡이츠/.test(key)) return 'food';
    return (near && known.get(near)) || GUESSES.find(([, pattern]) => pattern.test(place))?.[0] || 'other';
  };
};

const isSpent = (text) => readAmounts(text).length > 0 || FOREIGN.test(text);

// 여러 건을 한 건씩 나눠요: 빈 줄, [Web발신], 누적·잔액 줄 뒤에서 끊어요. 카드 문자가 아닌 덩어리와, 카드 문자에 붙은 메모('점심 9,000원')는 버려요.
const splitBlocks = (raw) => {
  const blocks = [];
  let current = [];
  const push = () => { if (current.length) blocks.push(current.join('\n')); current = []; };
  raw.replace(/\r\n?/g, '\n').split('\n').forEach((line) => {
    if (/^\s*\[Web발신\]/.test(line)) push();
    if (!line.trim()) {
      if (isSpent(current.join('\n').replace(NOT_SPENT, ' '))) push();
      return;
    }
    current.push(line.trim());
    if (/누적|잔액/.test(line)) push();
  });
  push();
  return blocks.flatMap((block) => {
    const copied = block.split('\n');
    if (copied.every(isCopied)) return copied.map((line) => ({ text: line, copied: true }));
    const text = block.replace(NOT_SPENT, ' ');
    if (!isCardMessage(block)) return [];
    const lines = text.split('\n').filter((line) => line.trim());
    const isNote = (line) => isSpent(line) && !isCardMessage(line) && hasName(strip(line, ''));
    const spentLines = lines.filter((line) => isSpent(line) && !isNote(line));
    const approvals = (text.match(/승인|출금/g) || []).length;
    if (spentLines.length > 1 && (approvals > 1 || spentLines.filter((line) => PAID.test(line)).length > 1)) return spentLines.map((line) => ({ text: line }));
    // 쓴 곳과 금액이 한 줄에 있고 '승인'은 다른 줄에 있으면 그 줄이 메모처럼 보여요. 금액 줄이 그것뿐이면 버리지 않아요.
    const notes = spentLines.length ? lines.filter(isNote) : lines.filter(isNote).slice(1);
    return [{ text: lines.filter((line) => !notes.includes(line)).join('\n') }];
  });
};

// 복사한 한 줄: 메모는 적힌 그대로. 이번 달 안의 뒤 날짜는 그대로 두고, 더 뒤면 작년으로 봐요.
const readCopied = (line, { today, maxDate }) => {
  const [, month, day, name, amount, planned] = line.match(COPIED);
  const at = (year) => `${year}-${pad(month)}-${pad(day)}`;
  const year = Number(today.slice(0, 4));
  return { date: at(at(year) > maxDate ? year - 1 : year), amount: Number(amount.replace(/,/g, '')), place: name, planned: Boolean(planned) };
};

// 기록할 수 없는 까닭: [줄에 보여 줄 말, 이 한 건 때문에 마법사가 열렸을 때의 이유]
const checkItem = ({ date, amount, minDate, maxDate, planned = false }) => {
  if (planned) return ['아직 나가지 않은 고정 지출이에요', '아직 나가지 않은 고정 지출이라서'];
  if (amount < 1 || amount > MAX_AMOUNT) return ['금액을 읽을 수 없어요', '금액을 읽을 수 없어서'];
  if (date < minDate) return [`${Number(minDate.slice(5, 7))}월 1일부터 기록할 수 있어요`, '너무 오래된 날짜라서'];
  if (date > maxDate) return ['이번 달 뒤 날짜예요', '이번 달 뒤 날짜라서'];
  return ['', ''];
};

const LABELS = new Set(categories.map((item) => item.label));

export const parsePastedExpenses = (raw, { today, minDate, maxDate, history = [] }) => {
  const guess = makeCategoryGuess(history);
  return splitBlocks(String(raw || '').slice(0, MAX_LENGTH)).flatMap(({ text, copied }) => {
    if (copied) {
      const { date, amount, place, planned } = readCopied(text, { today, maxDate });
      const [problem, why] = checkItem({ date, amount, minDate, maxDate, planned });
      // 메모가 없던 지출은 카테고리 이름이 복사돼요. 메모로 넣지 않아요.
      return [{ date, amount, memo: LABELS.has(place) ? '' : parseImportMemo(place), category: guess(place), installment: '', problem, why }];
    }
    const { date, found } = readDate(text, today);
    const rest = found ? text.replace(found, ' ') : text;
    const amount = readAmounts(rest)[0];
    const foreign = amount === undefined && FOREIGN.test(rest);
    if (amount === undefined && !foreign) return [];
    const place = parseImportMemo(cleanPlace(readPlace(text, found)));
    const day = date || today;
    let problem = ''; // 줄에 보여 줄 말
    let why = ''; // 이 한 건 때문에 마법사가 열렸을 때의 이유
    if (/취소/.test(text)) [problem, why] = ['취소된 결제예요', '취소된 결제라서'];
    else if (/거절|승인\s*불가|한도\s*초과/.test(text)) [problem, why] = ['결제되지 않았어요', '결제되지 않은 내역이라서'];
    else if (/입금/.test(text)) [problem, why] = ['들어온 돈이에요', '들어온 돈이라서'];
    else if (foreign) [problem, why] = ['원화 금액이 없어요', '해외 결제에 원화 금액이 없어서'];
    else [problem, why] = checkItem({ date: day, amount, minDate, maxDate });
    return [{ date: day, amount: amount || 0, memo: place, category: guess(place), installment: text.match(/(\d+)\s*개월/)?.[1] || '', problem, why }];
  }).slice(0, MAX_ITEMS).map((item, id) => ({ id, ...item }));
};

// 이미 적은 지출: 날짜와 금액이 같으면 같은 결제로 봐요(메모는 고쳐 적었을 수 있어서). 붙여넣은 것끼리 겹쳐도 하나씩만 짝지어요.
export const markRecorded = (items, expenses) => {
  const left = new Map();
  expenses.forEach(({ date, amount }) => left.set(`${date}|${amount}`, (left.get(`${date}|${amount}`) || 0) + 1));
  return items.map((item) => {
    const key = `${item.date}|${item.amount}`;
    const count = item.problem ? 0 : left.get(key) || 0;
    if (count) left.set(key, count - 1);
    return { ...item, recorded: count > 0 };
  });
};

// 붙여넣기 마법사가 열린 이유(DESIGN.md 3.33). text가 null이면 클립보드를 읽지 못한 것
export const getPasteReason = (text, items) => {
  let why = '지출이 여러 건이라';
  if (text === null) why = '클립보드를 읽지 못해서';
  else if (!text.trim()) why = '클립보드에 저장된 내용이 없어서';
  else if (!items.length) why = '카드 문자를 찾지 못해서';
  else if (items.length === 1) why = items[0].why;
  return `${why} 마법사가 열렸어요.`;
};
