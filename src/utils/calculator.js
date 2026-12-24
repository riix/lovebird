// 계산기(DESIGN.md 3.19): eval 없이 숫자·연산자 토큰을 곱셈·나눗셈 먼저 계산해요.
export const OPERATORS = { '+': '+', '-': '−', '*': '×', '/': '÷' };
// 자릿수: 정수 9자리(지출 금액과 같은 억 단위), 소수 둘째 자리까지. %를 누른 숫자만 넷째 자리까지 그대로 둬요(2.5% → 0.025).
const MAX_INT_DIGITS = 9;
const MAX_DECIMALS = 2;
const MAX_PERCENT_DECIMALS = 4;

export const initialCalc = { tokens: [], current: '0', justEvaluated: false, error: '' };

const isOperator = (token) => token in OPERATORS;

// 부동소수 오차 정리(0.1+0.2 → 0.3)
const tidy = (value) => Number(Number(value).toPrecision(14));

const roundTo = (value, decimals) => {
  const unit = 10 ** decimals;
  return (Math.sign(value) * Math.round(tidy(Math.abs(value) * unit))) / unit || 0;
};

// 결과는 소수 둘째 자리에서 반올림해요. 9자리를 넘으면 잘린 숫자 대신 알릴 수 있게 isOver로 돌려줘요.
const toResult = (value) => {
  const rounded = roundTo(value, MAX_DECIMALS);
  return { value: rounded, isOver: Math.abs(rounded) >= 10 ** MAX_INT_DIGITS };
};

// 자릿수가 남아 있을 때만 숫자를 붙여요.
const appendDigit = (text, digit) => {
  if (text === '0') return digit;
  const [int, frac] = text.split('.');
  const isFull = frac === undefined ? int.replace('-', '').length >= MAX_INT_DIGITS : frac.length >= MAX_DECIMALS;
  return isFull ? text : text + digit;
};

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

export const calcReducer = (state, key) => {
  const { tokens, current, justEvaluated } = state;
  if (key === 'clear') return initialCalc;
  if (state.error && key !== 'clear') return initialCalc;
  if (/^\d$/.test(key) || key === '00') {
    if (justEvaluated) return { ...initialCalc, current: key === '00' ? '0' : key };
    return { ...state, current: [...key].reduce(appendDigit, current) };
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
  if (key === 'percent') {
    const value = tidy(Number(current) / 100);
    // 더 작아지면 반올림돼 다른 숫자가 되니 누르지 않은 것으로 둬요.
    if (roundTo(value, MAX_PERCENT_DECIMALS) !== value) return state;
    return { ...state, tokens: justEvaluated ? [] : tokens, current: String(value), justEvaluated: false };
  }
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
    const { value, isOver } = toResult(result);
    if (isOver) return { ...state, error: '9자리를 넘었어요' };
    return { tokens: full, current: String(value), justEvaluated: true, error: '' };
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

// 계산 중이면 지금까지의 식 결과를, 아니면 입력 중인 숫자를 보여줘요. 0으로 나누거나 9자리를 넘으면 null이에요.
export const liveResult = ({ tokens, current, justEvaluated }) => {
  if (!tokens.length || justEvaluated) return Number(current);
  const result = evaluate([...tokens, String(Number(current))]);
  if (result === null) return null;
  const { value, isOver } = toResult(result);
  return isOver ? null : value;
};
