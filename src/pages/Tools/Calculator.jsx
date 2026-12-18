import { useEffect, useReducer } from 'react';
import { useNavigate } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import Icon from '../../components/layout/Icon.jsx';
import { calcReducer, formatExpression, formatNumber, initialCalc, liveResult } from '../../utils/calculator.js';

const MAX_AMOUNT = 999999999;

// 계산기 자판: [보이는 글자, 누른 값, 종류]
const keys = [
  ['AC', 'clear', 'fn'], [<Icon name="backspace" size={26} strokeWidth={1.9} />, 'back', 'fn'], ['%', 'percent', 'fn'], ['÷', '/', 'op'],
  ['7', '7'], ['8', '8'], ['9', '9'], ['×', '*', 'op'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['−', '-', 'op'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 'op'],
  ['00', '00'], ['0', '0'], ['.', '.'], ['=', 'equals', 'eq'],
];

// PC 키보드도 받아요.
const keyboardMap = { Enter: 'equals', '=': 'equals', Backspace: 'back', Escape: 'clear', Delete: 'clear', '%': 'percent', '+': '+', '-': '-', '*': '*', x: '*', '/': '/', '.': '.' };

const Calculator = ({ household, me, partner, onRecordAmount }) => {
  const navigate = useNavigate();
  const [state, press] = useReducer(calcReducer, initialCalc);
  const result = liveResult(state);
  const amount = result === null ? 0 : Math.round(result);
  const canRecord = !state.error && amount >= 1 && amount <= MAX_AMOUNT;
  const expression = state.tokens.length ? `${formatExpression(state.tokens)}${state.justEvaluated ? ' =' : ` ${state.current === '0' ? '' : formatNumber(state.current)}`}` : '';
  const display = state.error || (state.justEvaluated || !state.tokens.length ? formatNumber(state.current) : (result === null ? '—' : formatNumber(String(result))));

  useEffect(() => {
    const onKey = (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      // 지출 기록 창 같은 입력 중에는 건드리지 않아요.
      if (event.target.closest?.('input, textarea, select, [role="dialog"]')) return;
      const key = /^\d$/.test(event.key) ? event.key : keyboardMap[event.key];
      if (!key) return;
      event.preventDefault();
      press(key);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page calculator-page">
        <header className="tool-header">
          <button type="button" className="tool-back" onClick={() => navigate('/tools')} aria-label="미니앱으로 돌아가기"><Icon name="chevronLeft" size={22} strokeWidth={2.2} /></button>
          <h1>계산기</h1>
        </header>
        <div className="calc">
          <div className="calc-display" aria-live="polite">
            <p className="calc-expression">{expression || '\u00a0'}</p>
            <p className={`calc-result${state.error ? ' is-error' : ''}${state.tokens.length && !state.justEvaluated ? ' is-preview' : ''}`}>{display}</p>
          </div>
          <div className="calc-keys">
            {keys.map(([label, value, kind]) => (
              <button type="button" key={value} className={`calc-key${kind ? ` is-${kind}` : ''}`} onClick={() => press(value)} aria-label={value === 'back' ? '지우기' : undefined}>{label}</button>
            ))}
          </div>
          <button type="button" className="calc-record" disabled={!canRecord} onClick={() => onRecordAmount(amount)}>
            <Icon name="plus" size={18} strokeWidth={2.2} />
            {canRecord ? `${amount.toLocaleString('ko-KR')}원 지출로 기록` : '지출로 기록'}
          </button>
        </div>
      </div>
    </AppShell>
  );
};

export default Calculator;
