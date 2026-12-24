import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import ToolHeader from './ToolHeader.jsx';
import { fadeReset } from '../../utils/motion.js';
import { LADDER_LEVELS, MAX_PLAYERS, MIN_PLAYERS, makeRungs, tracePath } from '../../utils/ladder.js';

const STORAGE_KEY = 'inko.ladder';
const NAME_MAX = 8;
const RESULT_MAX = 10;
const LADDER_HEIGHT = 300;

const DEFAULT_PLAYERS = 4;
const SAVE_VERSION = 2; // 2: 기본 참가자를 2명에서 4명으로 바꾼 뒤

const resize = (list, count, fill) => Array.from({ length: count }, (_, i) => list[i] ?? fill(i));
const resizeSetup = ({ names, results }, count) => ({
  names: resize(names, count, (i) => `참가자${i + 1}`),
  results: resize(results, count, () => '꽝'),
});

const defaultSetup = (me, partner, count = DEFAULT_PLAYERS) => resizeSetup({
  names: [me?.nickname || '나', partner?.nickname || '상대방'],
  results: ['커피 사기'],
}, count);

const readSaved = (me, partner) => {
  try {
    const { version, ...saved } = JSON.parse(localStorage.getItem(STORAGE_KEY));
    // 화면을 열기만 해도 저장돼서, 고친 적 없는 예전 기본값(2명)은 새 기본값으로 바꿔요.
    if (!version && JSON.stringify(saved) === JSON.stringify(defaultSetup(me, partner, 2))) return null;
    return saved;
  } catch { return null; }
};

// 사다리 그림: 너비는 화면에 맞춰 재고, 좌표는 px로 그려요(선이 늘어나지 않게).
// 새 사다리마다(부모가 key를 바꿔요) 세로줄이 위에서 아래로 그려지고, 가로줄이 위층부터 차례로 왼→오로 그어져요.
const RAIL_STAGGER = 0.05;
const RUNG_START = 0.32;
const RUNG_STAGGER = 0.045;
const LadderBoard = ({ count, rungs, traces, onDone }) => {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const node = wrapRef.current;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const x = (col) => ((col + 0.5) * width) / count;
  const y = (level) => (level * LADDER_HEIGHT) / LADDER_LEVELS;
  return (
    <div className="ladder-board" ref={wrapRef}>
      {width > 0 && (
        <svg width={width} height={LADDER_HEIGHT} viewBox={`0 0 ${width} ${LADDER_HEIGHT}`} aria-hidden="true">
          {Array.from({ length: count }, (_, col) => <path key={`v${col}`} className="ladder-line is-rail" d={`M${x(col)} 0V${LADDER_HEIGHT}`} pathLength="1" style={{ animationDelay: `${col * RAIL_STAGGER}s` }} />)}
          {rungs.map((row, level) => row.map((on, i) => on && <path key={`h${level}-${i}`} className="ladder-line is-rung" d={`M${x(i)} ${y(level + 0.5)}H${x(i + 1)}`} pathLength="1" style={{ animationDelay: `${RUNG_START + level * RUNG_STAGGER}s` }} />))}
          {traces.map(({ start, points }) => (
            <path
              key={start}
              className={`ladder-trace is-p${start}`}
              d={points.map(([col, level], i) => `${i ? 'L' : 'M'}${x(col)} ${y(level)}`).join(' ')}
              pathLength="1"
              onAnimationEnd={() => onDone(start)}
            />
          ))}
        </svg>
      )}
    </div>
  );
};

const Ladder = ({ household, me, partner, onRecordResult }) => {
  const [setup, setSetup] = useState(() => readSaved(me, partner) || defaultSetup(me, partner));
  const [stage, setStage] = useState('setup'); // setup | play
  const [rungs, setRungs] = useState([]);
  const [traced, setTraced] = useState([]); // 그리기 시작한 참가자
  const [revealed, setRevealed] = useState([]); // 선이 끝까지 내려가 결과가 열린 참가자
  const [build, setBuild] = useState(0); // 새 사다리를 그릴 때마다 늘려요
  const pageRef = useRef(null);
  const count = setup.names.length;

  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...setup, version: SAVE_VERSION })); }, [setup]);

  const setCount = (next) => {
    const n = Math.min(MAX_PLAYERS, Math.max(MIN_PLAYERS, next));
    setSetup((current) => resizeSetup(current, n));
  };
  const edit = (key, index, value, max) => setSetup((current) => ({ ...current, [key]: current[key].map((item, i) => (i === index ? Array.from(value).slice(0, max).join('') : item)) }));
  const label = (key, i) => setup[key][i].trim() || (key === 'names' ? `참가자${i + 1}` : '꽝');

  const start = () => { setRungs(makeRungs(count)); setBuild((n) => n + 1); setTraced([]); setRevealed([]); setStage('play'); };
  // 이름·결과를 처음 값으로, 사다리 화면이면 새 사다리로
  const fresh = defaultSetup(me, partner);
  const isDirty = JSON.stringify(setup) !== JSON.stringify(fresh) || traced.length > 0;
  const reset = () => {
    fadeReset(pageRef.current);
    setSetup(fresh);
    setRungs(makeRungs(fresh.names.length));
    setBuild((n) => n + 1);
    setTraced([]);
    setRevealed([]);
  };
  const trace = (i) => setTraced((current) => (current.includes(i) ? current : [...current, i]));
  const traceAll = () => setTraced((current) => [...current, ...setup.names.map((_, i) => i).filter((i) => !current.includes(i))]);
  const traces = traced.map((i) => ({ start: i, ...tracePath(rungs, i) }));
  const endOf = Object.fromEntries(traces.map((item) => [item.end, item.start]));
  const done = (i) => setRevealed((current) => (current.includes(i) ? current : [...current, i]));
  const revealedEnds = new Set(traces.filter((item) => revealed.includes(item.start)).map((item) => item.end));
  const results = traces.filter((item) => revealed.includes(item.start));
  // 화면 읽기: 방금 열린 결과 하나, 모두 열렸으면 전체를 읽어요.
  const spoken = (revealed.length === count ? setup.names.map((_, i) => i) : revealed.slice(-1))
    .map((i) => results.find((item) => item.start === i)).filter(Boolean)
    .map((item) => `${label('names', item.start)}, ${label('results', item.end)}`).join('. ');

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page ladder-page">
        <ToolHeader title="사다리타기" onReset={reset} canReset={isDirty} />
        <span className="sr-only" role="status">{stage === 'play' ? spoken : ''}</span>

        {stage === 'setup' ? (
          <div className="ladder-setup" ref={pageRef}>
            <div className="ladder-count">
              <span>몇 명이 하나요?</span>
              <div className="stepper">
                <button type="button" onClick={() => setCount(count - 1)} disabled={count <= MIN_PLAYERS} aria-label="한 명 빼기">−</button>
                <b>{count}명</b>
                <button type="button" onClick={() => setCount(count + 1)} disabled={count >= MAX_PLAYERS} aria-label="한 명 더하기">+</button>
              </div>
            </div>
            <div className="ladder-fields">
              <p className="field-label">참가자</p>
              <p className="field-label">결과</p>
              {setup.names.map((name, i) => (
                <div className="ladder-field-row" key={i}>
                  <input className={`text-input ladder-name-input is-p${i}`} value={name} placeholder={`참가자${i + 1}`} aria-label={`참가자 ${i + 1}`} onChange={(event) => edit('names', i, event.target.value, NAME_MAX)} />
                  <input className="text-input" value={setup.results[i]} placeholder="꽝" aria-label={`결과 ${i + 1}`} onChange={(event) => edit('results', i, event.target.value, RESULT_MAX)} />
                </div>
              ))}
            </div>
            <button type="button" className="calc-record" onClick={start}>사다리 만들기</button>
          </div>
        ) : (
          <div className="ladder-play" ref={pageRef} style={{ '--ladder-count': count }}>
            <div className="ladder-row">
              {setup.names.map((_, i) => (
                <button type="button" key={i} className={`ladder-name is-p${i}${traced.includes(i) ? ' is-picked' : ''}`} aria-pressed={traced.includes(i)} onClick={() => trace(i)}>{label('names', i)}</button>
              ))}
            </div>
            <LadderBoard key={build} count={count} rungs={rungs} traces={traces} onDone={done} />
            <div className="ladder-row">
              {setup.results.map((_, col) => (
                <span key={col} className={`ladder-result${revealedEnds.has(col) ? ` is-open is-p${endOf[col]}` : ''}`}>
                  {/* 열릴 때 카드 뒤집듯 돌아 열리고, 꽝이 아니면 작은 하트가 톡 튀어 올라요(key로 다시 그려 재생). */}
                  <span key={revealedEnds.has(col) ? 'open' : 'closed'} className="ladder-result-face">{revealedEnds.has(col) ? label('results', col) : '?'}</span>
                  {revealedEnds.has(col) && label('results', col) !== '꽝' && <span className="ladder-heart" aria-hidden="true"><Icon name="heart" size={16} strokeWidth={2} /></span>}
                </span>
              ))}
            </div>
            <p className="ladder-hint">{traced.length ? '\u00a0' : '이름을 누르면 사다리를 타고 내려가요'}</p>
            {results.length > 0 && (
              <ul className="ladder-summary">
                {results.map(({ start: i, end }) => (
                  <li key={i}>
                    <span className={`ladder-dot is-p${i}`} aria-hidden="true" />
                    <b>{label('names', i)}</b>
                    <Icon name="arrow" size={14} />
                    <span>{label('results', end)}</span>
                    {label('results', end) !== '꽝' && <button type="button" className="text-link" onClick={() => onRecordResult(`${label('results', end)} (사다리타기)`)}>지출 기록</button>}
                  </li>
                ))}
              </ul>
            )}
            <div className="ladder-actions">
              <button type="button" className="button-secondary" onClick={start}><Icon name="repeat" size={16} />새 사다리</button>
              <button type="button" className="button-primary" onClick={traceAll} disabled={traced.length === count}>모두 보기</button>
            </div>
            <button type="button" className="text-link ladder-edit" onClick={() => setStage('setup')}>이름·결과 고치기</button>
          </div>
        )}
      </div>
    </AppShell>
  );
};

export default Ladder;
