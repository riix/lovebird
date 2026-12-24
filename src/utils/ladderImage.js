import { LADDER_LEVELS } from './ladder.js';
import { formatDay, localToday } from './month.js';

// 사다리타기 결과 이미지(DESIGN.md 3.19): 색칠한 사다리 아래에 '이름 → 결과'를 적은 PNG. 라이브러리 없이 캔버스에 그려요.
// 단위는 화면 px이고 SCALE배로 크게 그려요. 모양은 화면의 사다리(tools.less)와 맞춰요.
const SCALE = 3;
const WIDTH = 400;
const PAD = 24;
const INNER = WIDTH - PAD * 2;
const HEADER = 72; // 제목과 날짜 줄
const CHIP = 40;
const CHIP_GAP = 4;
const LADDER = 300;
const LADDER_GAP = 8;
const LIST_GAP = 20;
const ROW = 40;

const readToken = (styles, name) => styles.getPropertyValue(name).trim();

// 참가자 색은 화면과 같은 .is-p0~.is-p5에서 읽어요.
const readPlayerColors = (count) => {
  const probe = document.createElement('span');
  probe.hidden = true;
  document.body.appendChild(probe);
  const colors = Array.from({ length: count }, (_, i) => {
    probe.className = `is-p${i}`;
    const styles = getComputedStyle(probe);
    const line = readToken(styles, '--player');
    return { line, ink: readToken(styles, '--player-ink') || line };
  });
  probe.remove();
  return colors;
};

const fitText = (context, text, max) => {
  if (context.measureText(text).width <= max) return text;
  const letters = Array.from(text);
  while (letters.length && context.measureText(`${letters.join('')}…`).width > max) letters.pop();
  return `${letters.join('')}…`;
};

const strokePoints = (context, points, color, width) => {
  context.beginPath();
  points.forEach(([x, y], i) => (i ? context.lineTo(x, y) : context.moveTo(x, y)));
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
};

// names·results: 화면에 보이는 이름과 결과(왼쪽부터), traces: [{ start, end, points }], runs: 몇 번째 실행인지
export const createLadderImage = async ({ names, results, rungs, traces, runs }) => {
  const today = localToday();
  const count = names.length;
  const title = '잉꼬 · 사다리타기';
  const caption = `${today.slice(0, 4)}. ${formatDay(today)} · ${runs}번째 실행`;
  const root = getComputedStyle(document.documentElement);
  const color = (name) => readToken(root, `--color-${name}`);
  const players = readPlayerColors(count);
  const font = (weight, size) => `${weight} ${size}px ${readToken(root, '--font-sans')}`;

  // 글꼴은 쓰는 글자만 나눠 받으므로, 그릴 글자를 먼저 받아 둬요. 못 받으면 기기 글꼴로 그려요.
  const letters = [title, caption, ...names, ...results, '→…'].join('');
  await Promise.all([400, 700].map((weight) => document.fonts?.load(font(weight, 16), letters))).catch(() => {});

  const ladderTop = PAD + HEADER + CHIP + LADDER_GAP;
  const resultTop = ladderTop + LADDER + LADDER_GAP;
  const listTop = resultTop + CHIP + LIST_GAP;
  const height = listTop + ROW * count + PAD - 8;
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * SCALE;
  canvas.height = height * SCALE;
  const context = canvas.getContext('2d');
  context.scale(SCALE, SCALE);
  context.fillStyle = color('surface');
  context.fillRect(0, 0, WIDTH, height);
  context.textBaseline = 'middle';
  context.lineCap = 'round';
  context.lineJoin = 'round';

  const write = (text, x, y, { weight = 400, size, fill, max = INNER, align = 'left' }) => {
    context.font = font(weight, size);
    context.fillStyle = fill;
    context.textAlign = align;
    const fitted = fitText(context, text, max);
    context.fillText(fitted, x, y);
    return context.measureText(fitted).width;
  };

  write(title, PAD, PAD + 12, { weight: 700, size: 20, fill: color('text-strong') });
  write(caption, PAD, PAD + 40, { size: 14, fill: color('text-muted') });

  // 이름·결과 칸
  const chipWidth = (INNER - CHIP_GAP * (count - 1)) / count;
  const drawChip = (text, col, top, fill) => {
    const left = PAD + col * (chipWidth + CHIP_GAP);
    context.beginPath();
    // roundRect가 없는 예전 브라우저(iOS 15 등)는 네모로 그려요.
    if (context.roundRect) context.roundRect(left, top, chipWidth, CHIP, 10);
    else context.rect(left, top, chipWidth, CHIP);
    context.fillStyle = fill;
    context.fill();
    write(text, left + chipWidth / 2, top + CHIP / 2, { weight: 700, size: 12, fill: color('on-strong'), max: chipWidth - 8, align: 'center' });
  };
  names.forEach((name, i) => drawChip(name, i, PAD + HEADER, players[i].ink));
  traces.forEach(({ start, end }) => drawChip(results[end], end, resultTop, players[start].ink));

  // 사다리
  const x = (col) => PAD + col * (chipWidth + CHIP_GAP) + chipWidth / 2;
  const y = (level) => ladderTop + (level * LADDER) / LADDER_LEVELS;
  const line = color('ladder-line');
  names.forEach((_, col) => strokePoints(context, [[x(col), y(0)], [x(col), y(LADDER_LEVELS)]], line, 3));
  rungs.forEach((row, level) => row.forEach((on, i) => on && strokePoints(context, [[x(i), y(level + 0.5)], [x(i + 1), y(level + 0.5)]], line, 3)));
  traces.forEach(({ start, points }) => strokePoints(context, points.map(([col, level]) => [x(col), y(level)]), players[start].line, 5));

  // 결과 목록: 참가자 순서대로 '이름 → 결과'
  [...traces].sort((a, b) => a.start - b.start).forEach(({ start, end }, row) => {
    const top = listTop + ROW * row;
    const middle = top + ROW / 2;
    strokePoints(context, [[PAD, top], [WIDTH - PAD, top]], color('border'), 1);
    context.beginPath();
    context.arc(PAD + 4, middle, 4, 0, Math.PI * 2);
    context.fillStyle = players[start].line;
    context.fill();
    const nameLeft = PAD + 16;
    const arrowLeft = nameLeft + 8 + write(names[start], nameLeft, middle, { weight: 700, size: 16, fill: color('text-strong'), max: INNER / 2 - 24 });
    const resultLeft = arrowLeft + 8 + write('→', arrowLeft, middle, { size: 16, fill: color('text-muted') });
    write(results[end], resultLeft, middle, { size: 16, fill: color('text'), max: WIDTH - PAD - resultLeft });
  });

  const blob = await new Promise((resolve) => { canvas.toBlob(resolve, 'image/png'); });
  if (!blob) throw new Error('이미지를 만들지 못했어요. 다시 시도해 주세요.');
  return new File([blob], `inko_ladder_${today.replaceAll('-', '')}_${String(runs).padStart(3, '0')}.png`, { type: 'image/png' });
};
