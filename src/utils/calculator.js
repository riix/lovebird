// 계산기(DESIGN.md 3.19): eval 없이 숫자·연산자 토큰을 곱셈·나눗셈 먼저 계산해요.
export const OPERATORS = { '+': '+', '-': '−', '*': '×', '/': '÷' };
const MAX_DIGITS = 12;

export const initialCalc = { tokens: [], current: '0', justEvaluated: false, error: '' };

const isOperator = (token) => token in OPERATORS;

// 부동소수 오차 정리(0.1+0.2 → 0.3), 소수 8자리까지
const tidy = (value) => Number(Number(value).toPrecision(12));

export const evaluate = (tokens) => {
  if (!tokens.length) return 0;
  const list = isOperator(tokens[tokens.length - 1]) ? tokens.slice(0, -1) : tokens;
  const terms = [Number(list[0])];
  const ops = [];
  for (let i = 1; i < list.length; i += 2) {
    const op = list[i];
    const value = Number(list[i + 1]);
    if (op === '*' || op === '/') {
      if (op === '/' && value === 0) return null;
      const last = terms.pop();
      terms.push(op === '*' ? last * value : last / value);
    } else {
      ops.push(op);
      terms.push(value);
    }
  }
  const total = terms.reduce((sum, value, index) => (index === 0 ? value : ops[index - 1] === '+' ? sum + value : sum - value), 0);
  return tidy(total);
};

const toCurrentString = (value) => {
  const text = String(tidy(value));
  return text.includes('e') ? '0' : text;
};

export const calcReducer = (state, key) => {
  const { tokens, current, justEvaluated } = state;
  if (key === 'clear') return initialCalc;
  if (state.error && key !== 'clear') return initialCalc;
  if (/^\d$/.test(key) || key === '00') {
    if (justEvaluated) return { ...initialCalc, current: key === '00' ? '0' : key };
    const digits = current.replace(/[-.]/g, '').length;
    if (digits >= MAX_DIGITS) return state;
    if (current === '0') return { ...state, current: key === '00' ? '0' : key };
    return { ...state, current: current + key };
  }
  if (key === '.') {
    if (justEvaluated) return { ...initialCalc, current: '0.' };
    if (current.includes('.')) return state;
    return { ...state, current: `${current}.` };
  }
  if (key === 'back') {
    if (justEvaluated) return { ...state, tokens: [], justEvaluated: false };
    if (current !== '0') return { ...state, current: current.length > 1 && current !== '-0' ? current.slice(0, -1).replace(/^-$/, '0') || '0' : '0' };
    // 지금 숫자가 0이면 앞의 연산자를 지우고 그 앞 숫자를 다시 고칠 수 있게 꺼내요.
    if (tokens.length >= 2) return { ...state, tokens: tokens.slice(0, -2), current: tokens[tokens.length - 2] };
    return state;
  }
  if (key === 'percent') return { ...state, current: toCurrentString(Number(current) / 100), justEvaluated: false };
  if (isOperator(key)) {
    if (justEvaluated) return { ...initialCalc, tokens: [current, key] };
    // 숫자를 아직 안 넣었으면 연산자만 바꿔요.
    if (current === '0' && tokens.length && isOperator(tokens[tokens.length - 1])) return { ...state, tokens: [...tokens.slice(0, -1), key] };
    return { ...state, tokens: [...tokens, String(Number(current)), key], current: '0' };
  }
  if (key === 'equals') {
    if (justEvaluated || !tokens.length) return state;
    const full = [...tokens, String(Number(current))];
    const result = evaluate(full);
    if (result === null) return { ...state, error: '0으로 나눌 수 없어요' };
    return { tokens: full, current: toCurrentString(result), justEvaluated: true, error: '' };
  }
  return state;
};

// 화면에 보여줄 숫자: 세 자리 쉼표, 입력 중인 소수점은 그대로
export const formatNumber = (text) => {
  const [int, frac] = String(text).split('.');
  const sign = int.startsWith('-') ? '-' : '';
  const body = Number(int.replace('-', '')).toLocaleString('ko-KR');
  return `${sign}${body}${frac !== undefined ? `.${frac}` : ''}`;
};

export const formatExpression = (tokens) => tokens.map((token) => (isOperator(token) ? OPERATORS[token] : formatNumber(token))).join(' ');

// 계산 중이면 지금까지의 식 결과를, 아니면 입력 중인 숫자를 보여줘요.
export const liveResult = ({ tokens, current, justEvaluated }) => {
  if (!tokens.length || justEvaluated) return Number(current);
  return evaluate([...tokens, String(Number(current))]);
};
