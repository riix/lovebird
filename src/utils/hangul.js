// Korean-aware search helpers for memo autocomplete.
// Syllables are split into single jamo so a half-typed syllable still matches
// ("ㅅ", "스", "스탑" all find "스타벅스"), and a consonant-only query matches initials ("ㅅㅂ").

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
// Compound vowels and final clusters are split further, so "과" can be found from "고".
const SPLIT = {
  ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ',
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
};
const SYLLABLE_START = 0xac00;
const SYLLABLE_END = 0xd7a3;
const CONSONANTS = /^[ㄱ-ㅎ]+$/;

const syllableIndex = (char) => {
  const code = char.charCodeAt(0);
  return code >= SYLLABLE_START && code <= SYLLABLE_END ? code - SYLLABLE_START : -1;
};

const split = (jamo) => SPLIT[jamo] || jamo;

export const toJamo = (text) => Array.from(text.toLocaleLowerCase('ko-KR')).map((char) => {
  const index = syllableIndex(char);
  if (index < 0) return split(char);
  return CHO[Math.floor(index / 588)] + split(JUNG[Math.floor((index % 588) / 28)]) + split(JONG[index % 28]);
}).join('');

export const toChosung = (text) => Array.from(text.toLocaleLowerCase('ko-KR')).map((char) => {
  const index = syllableIndex(char);
  return index < 0 ? char : CHO[Math.floor(index / 588)];
}).join('');

// Builds a matcher for one query; call it with each candidate text.
export const createKoreanMatcher = (query) => {
  const trimmed = query.trim().toLocaleLowerCase('ko-KR');
  if (!trimmed) return () => true;
  const queryJamo = toJamo(trimmed);
  const compact = trimmed.replace(/\s+/g, '');
  const initialsOnly = CONSONANTS.test(compact);
  return (text) => {
    if (toJamo(text).includes(queryJamo)) return true;
    return initialsOnly && toChosung(text).replace(/\s+/g, '').includes(compact);
  };
};
