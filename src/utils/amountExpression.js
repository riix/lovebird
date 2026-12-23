// 금액 칸 사칙연산(DESIGN.md 3.7): '12,000+3,500×2'처럼 적은 식을 다듬고 계산해요. 계산은 계산기와 같은 규칙(곱셈·나눗셈 먼저)이에요.
import { evaluate, OPERATORS } from './calculator.js';
import { formatWon } from './currency.js';

// 금액은 9자리(억 단위, 최대 999,999,999원)까지만 적을 수 있어요.
export const MAX_AMOUNT_DIGITS = 9;
export const MAX_AMOUNT = 10 ** MAX_AMOUNT_DIGITS - 1;

const TOKEN = { '+': '+', '−': '-', '×': '*', '÷': '/' };
const comma = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// 숫자 하나: 앞자리 0 정리, 정수 자릿수 제한, 소수점은 하나만
const cleanNumber = (text, maxDigits, first) => {
  const [int, ...rest] = text.split('.');
  let head = int.replace(/^0+(?=\d)/, '').slice(0, maxDigits);
  if (!rest.length) return first && head === '0' ? '' : head;
  if (!head) head = '0';
  return `${head}.${rest.join('')}`;
};

// 입력한 글자 → 쉼표 없는 식. * / - x 는 × ÷ − 로 바꾸고, 연산자가 이어지면 마지막 것만 남겨요.
export const cleanExpression = (value, maxDigits) => {
  const text = String(value)
    .replace(/[*xX]/g, OPERATORS['*'])
    .replace(/\//g, OPERATORS['/'])
    .replace(/[-–—]/g, OPERATORS['-'])
    .replace(/[^\d.+−×÷]/g, '')
    .replace(/[+−×÷]+(?=[+−×÷])/g, '');
  const parts = text.split(/([+−×÷])/);
  const first = cleanNumber(parts[0], maxDigits, true);
  // 숫자 없이 연산자부터 시작할 수는 없어요.
  if (!first) return parts.length > 1 ? cleanExpression(parts.slice(2).join(''), maxDigits) : '';
  return first + parts.slice(1).map((part) => (part in TOKEN ? part : cleanNumber(part, maxDigits, false))).join('');
};

// 화면에 보이는 식: 숫자마다 세 자리 쉼표(소수점 아래는 그대로)
export const formatExpressionInput = (value, maxDigits) => cleanExpression(value, maxDigits).replace(/(\d+)(\.\d*)?/g, (_, int, frac = '') => comma(int) + frac);

export const isExpression = (value) => /[+−×÷.]/.test(value);

// 식의 값(원 단위 반올림). 끝에 남은 연산자는 빼고 계산하고, 0으로 나누면 null, 비었으면 0이에요.
export const evaluateAmount = (value) => {
  const tokens = value.replaceAll(',', '').split(/([+−×÷])/).filter(Boolean).map((part) => TOKEN[part] ?? part);
  const result = evaluate(tokens);
  return result === null ? null : Math.round(result);
};

// 저장할 수 없는 금액이면 이유를, 괜찮으면 빈 글자를 돌려줘요.
export const getAmountError = (amount) => {
  if (amount === null) return '0으로 나눌 수 없어요.';
  if (amount > MAX_AMOUNT) return `${formatWon(MAX_AMOUNT)}까지 입력할 수 있어요.`;
  if (amount < 1) return '1원부터 입력할 수 있어요.';
  return '';
};
