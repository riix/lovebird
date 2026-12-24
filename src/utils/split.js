// 회비 계산기(DESIGN.md 3.19) 계산 로직. 화면과 떼어 두어 따로 확인하기 쉽게 했어요.

export const MIN_PEOPLE = 2;
export const MAX_PEOPLE = 10;
export const UNIT = 10; // 몫은 10원 단위로 반올림

const roundUnit = (value) => Math.round(value / UNIT) * UNIT;

// 한 곳의 몫: 함께한 사람마다 금액 ÷ 인원을 10원 단위로 반올림하고,
// 반올림 차이는 낸 사람 몫에 맞춰요(낸 사람이 함께하지 않았으면 함께한 첫 사람).
export const placeShares = (place, peopleIds) => {
  const members = peopleIds.filter((id) => !place.excluded.includes(id));
  const amount = Number(place.amount) || 0;
  if (!members.length || amount <= 0) return {};
  const base = roundUnit(amount / members.length);
  const shares = Object.fromEntries(members.map((id) => [id, base]));
  const absorber = members.includes(place.payer) ? place.payer : members[0];
  shares[absorber] += amount - base * members.length;
  return shares;
};

// 사람별 몫·낸 돈·차액(받을 돈 +, 보낼 돈 −)
export const summarize = (people, places) => {
  const ids = people.map((person) => person.id);
  const rows = Object.fromEntries(ids.map((id) => [id, { share: 0, paid: 0 }]));
  places.forEach((place) => {
    const shares = placeShares(place, ids);
    Object.entries(shares).forEach(([id, value]) => { rows[id].share += value; });
    if (Object.keys(shares).length && rows[place.payer]) rows[place.payer].paid += Number(place.amount) || 0;
  });
  return people.map((person) => ({ ...person, ...rows[person.id], balance: rows[person.id].paid - rows[person.id].share }));
};

// 한 묶음(합이 0) 안에서는 가장 많이 보낼 사람 → 가장 많이 받을 사람 순서로 이어 줘요.
const settleGroup = (items) => {
  const debtors = items.filter((item) => item.balance < 0).map((item) => ({ id: item.id, left: -item.balance }));
  const creditors = items.filter((item) => item.balance > 0).map((item) => ({ id: item.id, left: item.balance }));
  const transfers = [];
  while (debtors.length && creditors.length) {
    debtors.sort((a, b) => b.left - a.left);
    creditors.sort((a, b) => b.left - a.left);
    const from = debtors[0];
    const to = creditors[0];
    const amount = Math.min(from.left, to.left);
    transfers.push({ from: from.id, to: to.id, amount });
    from.left -= amount;
    to.left -= amount;
    if (!from.left) debtors.shift();
    if (!to.left) creditors.shift();
  }
  return transfers;
};

// 송금 횟수가 가장 적은 목록: 차액이 있는 사람을 합이 0인 묶음으로 최대한 많이 나누면
// 송금 수 = 사람 수 − 묶음 수 로 가장 적어요. 최대 10명이라 모든 부분집합(2^10)을 봐도 가벼워요.
export const minTransfers = (summary) => {
  const items = summary.filter((row) => row.balance !== 0);
  const n = items.length;
  if (!n) return [];
  const size = 1 << n;
  const sum = new Array(size).fill(0);
  const best = new Array(size).fill(0);
  const prev = new Array(size).fill(-1);
  for (let mask = 1; mask < size; mask += 1) {
    const low = mask & -mask;
    sum[mask] = sum[mask ^ low] + items[Math.log2(low)].balance;
    for (let i = 0; i < n; i += 1) {
      const bit = 1 << i;
      if (!(mask & bit)) continue;
      const score = best[mask ^ bit];
      if (prev[mask] === -1 || score > best[mask]) { best[mask] = score; prev[mask] = mask ^ bit; }
    }
    if (sum[mask] === 0) best[mask] += 1;
  }
  // 거꾸로 따라가며 합이 0이 되는 지점에서 묶음을 잘라요.
  const groups = [];
  let mask = size - 1;
  let groupEnd = mask;
  while (mask) {
    const next = prev[mask];
    if (sum[next] === 0 && next !== 0) { groups.push(groupEnd ^ next); groupEnd = next; }
    mask = next;
  }
  groups.push(groupEnd);
  return groups.flatMap((group) => settleGroup(items.filter((_, i) => group & (1 << i))));
};

const won = (value) => `${value.toLocaleString('ko-KR')}원`;

// 카톡에 붙여 넣을 문구
export const shareText = ({ people, places, summary, transfers, nameOf, placeName }) => {
  const total = places.reduce((acc, place) => acc + (Number(place.amount) || 0), 0);
  const lines = ['[잉꼬 · 회비 정산]', `총 ${won(total)}`];
  places.forEach((place, i) => {
    const amount = Number(place.amount) || 0;
    if (!amount) return;
    const count = people.filter((person) => !place.excluded.includes(person.id)).length;
    lines.push(`· ${placeName(place, i)} ${won(amount)} (${count}명, ${nameOf(place.payer)} 결제)`);
  });
  lines.push('', '사람별 몫');
  summary.forEach((row) => lines.push(`· ${nameOf(row.id)} ${won(row.share)}`));
  lines.push('', transfers.length ? '보낼 돈' : '따로 보낼 돈은 없어요');
  transfers.forEach((item) => lines.push(`· ${nameOf(item.from)} → ${nameOf(item.to)} ${won(item.amount)}`));
  return lines.join('\n');
};
