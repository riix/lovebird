import regularUrl from '../assets/pdf/InkoPdf-Regular.ttf?url';
import semiboldUrl from '../assets/pdf/InkoPdf-SemiBold.ttf?url';
import { LIST_BRAND, buildListRows } from './listRows.js';

// 지출 목록 PDF(DESIGN.md 3.29). 기기 안에서 만들어요. jspdf와 글꼴은 버튼을 누를 때만 받아요.
// 단위는 pt(A4 세로 595 × 842).
const PAGE = { width: 595.28, height: 841.89, margin: 36, bottom: 48 };
const RIGHT = PAGE.width - PAGE.margin;
const SIZE = 9.5;
const LINE = 13; // 메모가 여러 줄일 때 줄 간격
const ROW_PAD = 4;
const HEAD_HEIGHT = 22;
const FONT = 'InkoPdf';
const COLOR = { text: '#161c19', muted: '#5c6560', planned: '#68706c', stripe: '#f2f4f2', line: '#dfe3e1', strong: '#161c19' };
// 형광펜과 '잉꼬' 초록은 화면과 같은 CSS 토큰에서 읽어요(variables.less).
const readColor = (token) => getComputedStyle(document.documentElement).getPropertyValue(token).trim();

// 메모 칸은 남는 폭을 모두 써요. 나갈 예정만 있는 목록은 쌓을 금액이 없어 '누적 합계' 칸을 빼요.
const getColumns = (hasTotals, wideDate) => {
  const fixed = [
    { key: 'date', label: '날짜', width: wideDate ? 66 : 46 },
    { key: 'memo', label: '메모' },
    { key: 'category', label: '카테고리', width: 88 },
    { key: 'name', label: '기록한 사람', width: 76 },
    { key: 'amount', label: '금액', width: 72, right: true },
    ...(hasTotals ? [{ key: 'runningTotal', label: '누적 합계', width: 78, right: true }] : []),
  ];
  const rest = RIGHT - PAGE.margin - fixed.reduce((sum, column) => sum + (column.width || 0), 0);
  let x = PAGE.margin;
  return fixed.map((column) => {
    const width = column.width || rest;
    const placed = { ...column, width, x };
    x += width;
    return placed;
  });
};

const loadFont = async (url) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('fetch error');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return binary;
};

// 눈에 보이는 한 글자씩 나눠요(여러 코드로 된 이모지도 하나로).
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter('ko', { granularity: 'grapheme' }) : null;
const splitGraphemes = (text) => (segmenter ? Array.from(segmenter.segment(text), (item) => item.segment) : Array.from(text));
const cleanText = (value) => String(value ?? '').normalize('NFC').replace(/[\s\u0000-\u001f\u007f]+/g, ' ').replace(/[\u200b\u2060\ufeff]/g, '').trim();

const GLYPH_PX = 64;
const GLYPH_FONT = `${GLYPH_PX}px "Pretendard Variable", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;

// PDF 글꼴에 없는 글자(이모지·한자·드문 한글)는 기기 글꼴로 그린 작은 그림으로 넣어요.
const createGlyphPainter = () => {
  const cache = new Map();
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return (grapheme) => {
    if (cache.has(grapheme)) return cache.get(grapheme);
    context.font = GLYPH_FONT;
    const width = Math.ceil(context.measureText(grapheme).width);
    let glyph = { width: 0 };
    if (width > 0) {
      canvas.width = width + 8; // 획이 폭을 조금 넘는 글자가 잘리지 않게 양옆 4px
      canvas.height = Math.ceil(GLYPH_PX * 1.4);
      context.font = GLYPH_FONT; // 크기를 바꾸면 설정이 풀려요
      context.fillStyle = COLOR.text;
      context.fillText(grapheme, 4, GLYPH_PX * 1.05);
      glyph = { width: width / GLYPH_PX, image: canvas.toDataURL('image/png'), boxWidth: canvas.width / GLYPH_PX, boxHeight: canvas.height / GLYPH_PX, alias: `glyph-${cache.size}` };
    }
    cache.set(grapheme, glyph);
    return glyph;
  };
};

// 글꼴에 있는 글자는 글자로, 없는 글자는 그림으로 재고 그리는 도구
const createWriter = (doc) => {
  const paint = createGlyphPainter();
  const widths = new Map();
  const setFont = (bold) => doc.setFont(FONT, bold ? 'bold' : 'normal');
  setFont(false);
  const { metadata } = doc.getFont();
  const covers = (grapheme) => Array.from(grapheme).every((char) => metadata.characterToGlyph(char.codePointAt(0)) > 0);

  // 1pt 크기일 때의 폭
  const unitWidth = (grapheme, bold) => {
    const key = `${bold ? 'b' : 'r'}${grapheme}`;
    if (!widths.has(key)) {
      setFont(bold);
      widths.set(key, covers(grapheme) ? doc.getStringUnitWidth(grapheme) : paint(grapheme).width);
    }
    return widths.get(key);
  };
  const measure = (graphemes, { size = SIZE, bold = false } = {}) => graphemes.reduce((sum, item) => sum + unitWidth(item, bold), 0) * size;

  // 폭에 맞춰 줄을 나눠요. 띄어쓰기에서 나누고, 한 낱말이 너무 길면 글자에서 나눠요.
  const wrap = (text, width, style) => {
    const lines = [];
    let line = [];
    splitGraphemes(text).forEach((grapheme) => {
      line.push(grapheme);
      if (line.length < 2 || grapheme === ' ' || measure(line, style) <= width) return;
      const space = line.lastIndexOf(' ');
      const cut = space > 0 ? space : line.length - 1;
      lines.push(line.slice(0, cut));
      line = line.slice(space > 0 ? cut + 1 : cut);
    });
    return [...lines, line];
  };
  const truncate = (text, width, style) => {
    const graphemes = splitGraphemes(text);
    if (measure(graphemes, style) <= width) return graphemes;
    while (graphemes.length && measure([...graphemes, '…'], style) > width) graphemes.pop();
    return [...graphemes, '…'];
  };

  const write = (graphemes, x, baseline, { size = SIZE, bold = false, color = COLOR.text, right = false } = {}) => {
    let cursor = right ? x - measure(graphemes, { size, bold }) : x;
    doc.setFontSize(size);
    doc.setTextColor(color);
    let run = '';
    let runStart = cursor;
    const flush = () => {
      if (!run) return;
      setFont(bold);
      doc.text(run, runStart, baseline);
      run = '';
    };
    graphemes.forEach((grapheme) => {
      const width = unitWidth(grapheme, bold) * size;
      if (covers(grapheme)) {
        if (!run) runStart = cursor;
        run += grapheme;
      } else {
        flush();
        const glyph = paint(grapheme);
        if (glyph.image) {
          const scale = size / GLYPH_PX;
          doc.addImage(glyph.image, 'PNG', cursor - 4 * scale, baseline - 1.05 * size, glyph.boxWidth * size, glyph.boxHeight * size, glyph.alias, 'FAST');
        }
      }
      cursor += width;
    });
    flush();
  };

  return { covers, measure, wrap, truncate, write };
};

// 목록 → PDF 파일.
// days: 화면에 보이는 순서 그대로의 [[날짜, 지출들], ...]. title: 맨 위 왼쪽 글자. count·total: 맨 위 오른쪽 두 줄('72건' 아래 '1,234,567원'). conditions: 제목 아래 작은 글자(고른 조건).
// flat: 고액순(날짜 묶음 없음). newestFirst: 최신순. wideDate: 날짜에 연도까지(여러 달을 찾은 결과). note: 표 아래 안내.
export const createListPdf = async ({ days, title, count, total, conditions = '', note = '', flat = false, newestFirst = false, wideDate = false }, fileName) => {
  const [{ jsPDF }, regular, semibold] = await Promise.all([import('jspdf'), loadFont(regularUrl), loadFont(semiboldUrl)]);
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true, putOnlyUsedFonts: true });
  doc.addFileToVFS('regular.ttf', regular);
  doc.addFont('regular.ttf', FONT, 'normal');
  doc.addFileToVFS('semibold.ttf', semibold);
  doc.addFont('semibold.ttf', FONT, 'bold');
  doc.setProperties({ title: cleanText(`${LIST_BRAND} · ${title}`) });
  doc.setLanguage('ko');

  const writer = createWriter(doc);
  const highlighter = readColor('--color-highlighter');
  const rows = buildListRows(days, { flat, newestFirst, wideDate }).map((row) => ({ ...row, memo: cleanText(row.memo), name: cleanText(row.name) }));
  const columns = getColumns(rows.some((row) => row.runningTotal), wideDate);
  const column = Object.fromEntries(columns.map((item) => [item.key, item]));

  // 그림으로 그릴 글자가 있으면 그 글자의 웹 글꼴부터 받아 둬요(안 받아져도 기기 글꼴로 그려요).
  const missing = [...new Set(splitGraphemes([title, conditions, ...rows.flatMap((row) => [row.memo, row.name])].map(cleanText).join(' ')))].filter((item) => !writer.covers(item));
  if (missing.length) await document.fonts?.load(GLYPH_FONT, missing.join('')).catch(() => {});

  const line = (y, color, weight) => {
    doc.setDrawColor(color);
    doc.setLineWidth(weight);
    doc.line(PAGE.margin, y, RIGHT, y);
  };
  const cellText = (item, graphemes, baseline, style) => writer.write(graphemes, item.right ? item.x + item.width : item.x, baseline, { ...style, right: item.right });
  const tableHead = (y) => {
    columns.forEach((item) => cellText(item, splitGraphemes(item.label), y + 14, { size: 8.5, bold: true, color: COLOR.muted }));
    line(y + HEAD_HEIGHT, COLOR.strong, 0.8);
    return y + HEAD_HEIGHT;
  };

  // 맨 위 두 줄: 오른쪽은 건수 아래 총액, 왼쪽은 제목 아래 고른 조건(없으면 제목이 총액과 같은 줄)
  const countText = splitGraphemes(count);
  const totalText = splitGraphemes(total);
  const titleStyle = { size: 15, bold: true };
  const countStyle = { size: 10, color: COLOR.muted };
  const totalStyle = { size: 14, bold: true };
  const firstLine = PAGE.margin + 9;
  let y = firstLine + 18;
  writer.write(countText, RIGHT, firstLine, { ...countStyle, right: true });
  writer.write(totalText, RIGHT, y, { ...totalStyle, right: true });
  const headWidth = RIGHT - PAGE.margin - Math.max(writer.measure(countText, countStyle), writer.measure(totalText, totalStyle)) - 16;
  const titleY = conditions ? firstLine + 2 : y;
  // '잉꼬'만 초록. 이름이 길면 뒤쪽 제목을 줄여서 오른쪽 합계와 겹치지 않아요.
  const brand = splitGraphemes(LIST_BRAND);
  const titleX = PAGE.margin + writer.measure(brand, titleStyle);
  writer.write(brand, PAGE.margin, titleY, { ...titleStyle, color: readColor('--color-primary') });
  writer.write(writer.truncate(` · ${cleanText(title)}`, headWidth - (titleX - PAGE.margin), titleStyle), titleX, titleY, titleStyle);
  if (conditions) writer.write(writer.truncate(cleanText(conditions), headWidth, { size: 9 }), PAGE.margin, y, { size: 9, color: COLOR.muted });
  y = tableHead(y + 12);

  rows.forEach((row, rowIndex) => {
    const lines = writer.wrap(row.memo, column.memo.width - 12);
    // '· 3번째'는 메모 끝에 이어 쓰고, 자리가 모자라면 통째로 다음 줄에 써요.
    const visit = splitGraphemes(row.visit);
    if (visit.length && writer.measure([...lines[lines.length - 1], ' ', ...visit]) > column.memo.width - 12) lines.push([]);
    // 날짜가 있는 줄은 요일까지 두 줄 높이
    const heightOf = (showsDate) => Math.max(lines.length, showsDate ? 2 : 1) * LINE + ROW_PAD * 2;
    let height = heightOf(row.startsDay);
    let startsPage = false;
    if (y + height > PAGE.height - PAGE.bottom) {
      line(y, COLOR.line, 0.5);
      doc.addPage();
      y = tableHead(PAGE.margin);
      startsPage = true;
      height = heightOf(true);
    } else if (row.startsDay && row !== rows[0]) {
      line(y, COLOR.line, 0.5); // 날이 바뀌는 곳에만 줄을 그어요
    }
    // 짝수 번째 줄에 옅은 바탕(목록 전체에서 세요). 위 줄에 그은 선은 덮지 않게 조금 아래부터 칠해요.
    if (rowIndex % 2 === 1) {
      doc.setFillColor(COLOR.stripe);
      doc.rect(PAGE.margin, y + 0.4, RIGHT - PAGE.margin, height - 0.4, 'F');
    }
    const color = row.planned ? COLOR.planned : COLOR.text;
    const baseline = y + ROW_PAD + 9.8;
    // 장이 바뀌어도 며칠인지 보이게 첫 줄에 날짜를 다시 써요.
    if (row.startsDay || startsPage) {
      const dateStyle = { color: row.startsDay && !row.planned ? COLOR.text : COLOR.planned };
      cellText(column.date, splitGraphemes(row.date), baseline, dateStyle);
      cellText(column.date, splitGraphemes(row.weekday), baseline + LINE, dateStyle);
    }
    lines.forEach((graphemes, index) => {
      const lineBase = baseline + index * LINE;
      if (row.highlighted && graphemes.length) {
        doc.setFillColor(highlighter);
        doc.rect(column.memo.x - 2, lineBase - 9, writer.measure(graphemes) + 4, 12, 'F');
      }
      writer.write(graphemes, column.memo.x, lineBase, { color });
      if (visit.length && index === lines.length - 1) {
        const visitX = column.memo.x + (graphemes.length ? writer.measure([...graphemes, ' ']) : 0);
        writer.write(visit, visitX, lineBase, { color: COLOR.muted });
      }
    });
    cellText(column.category, splitGraphemes(row.category), baseline, { color: row.planned ? COLOR.planned : COLOR.muted });
    cellText(column.name, writer.truncate(row.name, column.name.width - 6), baseline, { color: row.planned ? COLOR.planned : COLOR.muted });
    cellText(column.amount, splitGraphemes(row.amount), baseline, { color });
    if (row.runningTotal) cellText(column.runningTotal, splitGraphemes(row.runningTotal), baseline, { color: COLOR.text });
    y += height;
  });
  line(y, COLOR.strong, 0.8);
  if (note) {
    if (y + 20 > PAGE.height - PAGE.bottom) { doc.addPage(); y = PAGE.margin; }
    writer.write(splitGraphemes(note), PAGE.margin, y + 16, { size: 8.5, color: COLOR.muted });
  }

  const pages = doc.getNumberOfPages();
  for (let page = 1; pages > 1 && page <= pages; page += 1) {
    doc.setPage(page);
    const label = splitGraphemes(`${page} / ${pages}`);
    writer.write(label, (PAGE.width + writer.measure(label, { size: 8.5 })) / 2, PAGE.height - 24, { size: 8.5, color: COLOR.muted, right: true });
  }
  return new File([doc.output('blob')], fileName, { type: 'application/pdf' });
};
