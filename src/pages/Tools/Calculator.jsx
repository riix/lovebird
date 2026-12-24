import { useEffect, useReducer, useRef } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import ToolHeader from './ToolHeader.jsx';
import RollingNumber, { rollDuration } from '../../components/common/RollingNumber.jsx';
import useToolDraft, { readToolDraft } from '../../hooks/useToolDraft.js';
import { fadeReset } from '../../utils/motion.js';
import { calcReducer, formatExpression, formatNumber, initialCalc, liveResult } from '../../utils/calculator.js';

const DRAFT_KEY = 'inko.calculator';
const MAX_AMOUNT = 999999999;

// 계산기 자판: [보이는 글자, 누른 값, 종류]
const keys = [
  ['AC', 'clear', 'clear'], [<Icon name="backspace" size={26} strokeWidth={1.9} />, 'back', 'fn'], ['%', 'percent', 'fn'], ['÷', '/', 'op'],
  ['7', '7'], ['8', '8'], ['9', '9'], ['×', '*', 'op'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['−', '-', 'op'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 'op'],
  ['00', '00'], ['0', '0'], ['.', '.'], ['=', 'equals', 'eq'],
];

// PC 키보드도 받아요.
const keyboardMap = { Enter: 'equals', '=': 'equals', Backspace: 'back', Escape: 'clear', Delete: 'clear', '%': 'percent', '+': '+', '-': '-', '*': '*', x: '*', '/': '/', '.': '.' };

const Calculator = ({ household, me, partner, onRecordAmount }) => {
  const [state, dispatch] = useReducer(calcReducer, null, () => readToolDraft(DRAFT_KEY) || initialCalc);
  useToolDraft(DRAFT_KEY, state);
  // '='를 누를 때마다 결과를 새로 굴려요(오도미터 → 살짝 커졌다 돌아옴). 오류는 그때마다 흔들려요.
  const evalCount = useRef(0);
  const displayRef = useRef(null);
  const press = (key) => { if (key === 'equals') evalCount.current += 1; dispatch(key); };
  const pressRef = useRef(press);
  pressRef.current = press;
  const reset = () => { press('clear'); fadeReset(displayRef.current); };
  const isDirty = state.tokens.length > 0 || state.current !== '0' || Boolean(state.error);
  const result = liveResult(state);
  const amount = result === null ? 0 : Math.round(result);
  const canRecord = !state.error && amount >= 1 && amount <= MAX_AMOUNT;
  const expression = state.tokens.length ? `${formatExpression(state.tokens)}${state.justEvaluated ? ' =' : ` ${state.current === '0' ? '' : formatNumber(state.current)}`}` : '';
  const rolling = state.justEvaluated && !state.error && evalCount.current > 0;
  const display = state.error || (state.justEvaluated || !state.tokens.length ? formatNumber(state.current) : (result === null ? '—' : formatNumber(String(result))));

  useEffect(() => {
    // Tab으로 버튼에 와 있으면 Enter는 그 버튼을 눌러요. 계산기 자판은 마우스로 누르고 이어서 Enter를 치는 일이 많아 '='로 받아요.
    let tabbed = false;
    const onPointer = () => { tabbed = false; };
    const onKey = (event) => {
      if (event.key === 'Tab') { tabbed = true; return; }
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // 지출 기록 창 같은 입력 중에는 건드리지 않아요.
      if (event.target.closest?.('input, textarea, select, [role="dialog"]')) return;
      if (event.key === 'Enter' && event.target.closest?.(tabbed ? 'a, button' : 'a, button:not(.calc-key)')) return;
      const key = /^\d$/.test(event.key) ? event.key : keyboardMap[event.key];
      if (!key) return;
      event.preventDefault();
      pressRef.current(key);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPointer);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onPointer); };
  }, []);

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page calculator-page">
        <ToolHeader title="계산기" onReset={reset} canReset={isDirty} />
        <div className="calc">
          <div className="calc-display" aria-live="polite" ref={displayRef}>
            <p className="calc-expression">{expression || '\u00a0'}</p>
            <p key={state.error ? `e${evalCount.current}` : 'ok'} className={`calc-result${state.error ? ' is-error' : ''}${state.tokens.length && !state.justEvaluated ? ' is-preview' : ''}`}>
              {rolling ? (
                <span key={evalCount.current} className="calc-pop" style={{ animationDelay: `${rollDuration(display)}s` }}><RollingNumber text={display} /></span>
              ) : display}
            </p>
          </div>
          <div className="calc-keys">
            {keys.map(([label, value, kind]) => (
              <button type="button" key={value} className={`calc-key${kind ? ` is-${kind}` : ''}`} onClick={() => press(value)} aria-label={value === 'back' ? '지우기' : undefined}>{label}</button>
            ))}
          </div>
          <button type="button" className="calc-record" disabled={!canRecord} onClick={() => onRecordAmount(amount)}>
            <Icon name="plus" size={18} strokeWidth={2.2} />
            {canRecord ? `${amount.toLocaleString('ko-KR')}원 지출로 기록하기` : '지출로 기록하기'}
          </button>
        </div>
      </div>
    </AppShell>
  );
};

export default Calculator;
