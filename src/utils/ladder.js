// 사다리타기(DESIGN.md 3.19): 가로줄은 무작위, 이웃한 두 세로줄 사이마다 최소 하나씩, 같은 높이에 붙어 있는 가로줄은 없어요.
export const LADDER_LEVELS = 12;
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;

// 같은 자리 가로줄은 바로 이어지는 높이에 두 번 오지 않아요.
// rungs[level][i] = true면 그 높이에서 i번째와 i+1번째 세로줄이 이어져요.
export const makeRungs = (count, random = Math.random) => {
  const rungs = Array.from({ length: LADDER_LEVELS }, () => Array(count - 1).fill(false));
  for (let level = 1; level < LADDER_LEVELS - 1; level += 1) {
    for (let i = 0; i < count - 1; i += 1) {
      // 바로 위 높이에 같은 자리 가로줄이 있으면 건너뛰어요(지그재그로 보이지 않게).
      if (!rungs[level][i - 1] && !rungs[level - 1][i] && random() < 0.4) rungs[level][i] = true;
    }
  }
  // 한 번도 안 이어진 이웃 사이에는 빈 높이를 찾아 하나 넣어요.
  for (let i = 0; i < count - 1; i += 1) {
    if (rungs.some((row) => row[i])) continue;
    const free = [];
    for (let level = 1; level < LADDER_LEVELS - 1; level += 1) if (!rungs[level][i - 1] && !rungs[level][i + 1] && !rungs[level - 1][i] && !rungs[level + 1]?.[i]) free.push(level);
    const level = free[Math.floor(random() * free.length)] ?? 1;
    rungs[level][i] = true;
    rungs[level][i - 1] = false;
    rungs[level][i + 1] = false;
  }
  return rungs;
};

// 위에서 start번째 세로줄을 따라 내려가며 지나는 점들([열, 높이]). 마지막 점의 열이 결과 자리예요.
export const tracePath = (rungs, start) => {
  let col = start;
  const points = [[col, 0]];
  rungs.forEach((row, level) => {
    const y = level + 0.5;
    if (row[col]) { points.push([col, y], [col + 1, y]); col += 1; }
    else if (row[col - 1]) { points.push([col, y], [col - 1, y]); col -= 1; }
  });
  points.push([col, LADDER_LEVELS]);
  return { points, end: col };
};
