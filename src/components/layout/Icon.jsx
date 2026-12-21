const paths = {
  home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-7h6v7" /></>,
  list: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>,
  chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
  // 톱니 6개 외곽선 + 큰 가운데 구멍. 집·목록과 같은 선 굵기, 같은 크기(2.6~21.4)로 맞췄어요.
  settings: <><path d="M9.42 5.28L9.92 2.63L14.08 2.63L14.58 5.28A7.2 7.2 0 0 1 16.53 6.4L19.08 5.51L21.16 9.11L19.11 10.87A7.2 7.2 0 0 1 19.11 13.13L21.16 14.89L19.08 18.49L16.53 17.6A7.2 7.2 0 0 1 14.58 18.72L14.08 21.37L9.92 21.37L9.42 18.72A7.2 7.2 0 0 1 7.47 17.6L4.92 18.49L2.84 14.89L4.89 13.13A7.2 7.2 0 0 1 4.89 10.87L2.84 9.11L4.92 5.51L7.47 6.4A7.2 7.2 0 0 1 9.42 5.28Z" /><circle cx="12" cy="12" r="3.2" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  copy: <><rect x="8.5" y="8.5" width="12" height="12" rx="2" /><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5" /></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  chevronLeft: <><path d="m15 6-6 6 6 6" /></>,
  chevronRight: <><path d="m9 6 6 6-6 6" /></>,
  chevronUp: <><path d="m6 15 6-6 6 6" /></>,
  chevronDown: <><path d="m6 9 6 6 6-6" /></>,
  caretDown: <><path d="M6 9h12l-6 7z" fill="currentColor" /></>,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  close: <><path d="M6 6l12 12M18 6 6 18" /></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7" /></>,
  bars: <><path d="M6 19v-6M12 19V9M18 19V5" /></>,
  trendUp: <><path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  trendDown: <><path d="m3 7 6 6 4-4 8 8" /><path d="M15 17h6v-6" /></>,
  reset: <><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5" /><path d="M4 3.5v5h5" /></>,
  repeat: <><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" /><path d="M4 3v5h5" /><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16" /><path d="M20 21v-5h-5" /></>,
  // 가족 기념일(DESIGN.md 3.18): 생일 케이크, 결혼기념일 하트, 제사 초, 기타 별, 명절 달
  cake: <><path d="M4 21h16M5 21v-6.5A1.5 1.5 0 0 1 6.5 13h11a1.5 1.5 0 0 1 1.5 1.5V21" /><path d="M5 17c1.8 1 3.2-1 5-0s3.2 1 5 0 3.2-1 4 0" /><path d="M12 13V9.5" /><path d="M12 6.8c.9-.6 1.1-1.7 0-2.8-1.1 1.1-.9 2.2 0 2.8Z" /></>,
  heart: <><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.2a4.2 4.2 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" /></>,
  candle: <><path d="M8.5 21h7M9.5 21V11h5v10" /><path d="M12 11V8.8" /><path d="M12 6.6c1-.7 1.2-1.9 0-3.1-1.2 1.2-1 2.4 0 3.1Z" /></>,
  star: <><path d="m12 3.5 2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8Z" /></>,
  moon: <><path d="M19.5 14.6A7.8 7.8 0 1 1 9.4 4.5a6.2 6.2 0 0 0 10.1 10.1Z" /></>,
  tools: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" /></>,
  calculator: <><rect x="5" y="2.5" width="14" height="19" rx="2.5" /><path d="M8.5 6.5h7v3h-7z" /><path d="M8.5 13.5h.01M12 13.5h.01M15.5 13.5h.01M8.5 17h.01M12 17h.01M15.5 17h.01" strokeWidth="2.4" /></>,
  split: <><circle cx="8" cy="8" r="3" /><circle cx="17" cy="9.5" r="2.4" /><path d="M2.5 19.5c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" /><path d="M14.2 14.8c.9-.6 1.8-.9 2.8-.9 2.2 0 3.9 1.4 4.5 4" /></>,
  ladder: <><path d="M6 3v18M12 3v18M18 3v18" /><path d="M6 7h6M12 11.5h6M6 15h6M12 18.5h6" /></>,
  backspace: <><path d="M9 5h10.5A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5H9l-6-7Z" /><path d="m12.5 9.5 5 5M17.5 9.5l-5 5" /></>,
  // 수입/지출 결산(DESIGN.md 3.25): 보고서 한 장, 주수입 지갑, 추가수입 선물
  report: <><path d="M6.5 3h8L19 7.5V19.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3Z" /><path d="M14 3v5h5" /><path d="M8.5 12.5h7M8.5 16.5h5" /></>,
  wallet: <><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" /><rect x="4" y="8" width="16.5" height="11" rx="2.5" /><path d="M16 13.5h.01" strokeWidth="2.6" /></>,
  gift: <><rect x="3.5" y="8" width="17" height="4" rx="1" /><path d="M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12M12 8v13" /><path d="M12 8c-1.5-3.5-5.5-4-5.5-1.5S10 8 12 8Zm0 0c1.5-3.5 5.5-4 5.5-1.5S14 8 12 8Z" /></>,
  dots: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
};

// 채운 모양(하단 메뉴의 지금 탭, DESIGN.md 3.12): 외곽선과 같은 틀·같은 선 굵기에 안쪽만 채워요.
// 집은 문, 톱니바퀴는 가운데 구멍을 비우고(evenodd), 목록은 점을 키우고 줄을 굵게 해요.
const filledPaths = {
  home: <><path d="M5 9.5 12 3.6l7 5.9V20h-4.6v-7H9.6v7H5Z" fill="currentColor" /><path d="m3 10 9-7 9 7" /></>,
  list: <><path d="M8.5 6h12.5M8.5 12h12.5M8.5 18h12.5" strokeWidth="2.6" /><circle cx="3.6" cy="6" r="1.7" fill="currentColor" stroke="none" /><circle cx="3.6" cy="12" r="1.7" fill="currentColor" stroke="none" /><circle cx="3.6" cy="18" r="1.7" fill="currentColor" stroke="none" /></>,
  settings: <><path fillRule="evenodd" fill="currentColor" d="M9.42 5.28L9.92 2.63L14.08 2.63L14.58 5.28A7.2 7.2 0 0 1 16.53 6.4L19.08 5.51L21.16 9.11L19.11 10.87A7.2 7.2 0 0 1 19.11 13.13L21.16 14.89L19.08 18.49L16.53 17.6A7.2 7.2 0 0 1 14.58 18.72L14.08 21.37L9.92 21.37L9.42 18.72A7.2 7.2 0 0 1 7.47 17.6L4.92 18.49L2.84 14.89L4.89 13.13A7.2 7.2 0 0 1 4.89 10.87L2.84 9.11L4.92 5.51L7.47 6.4A7.2 7.2 0 0 1 9.42 5.28Z M12 8.8a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4Z" /></>,
};

filledPaths.report = <><path d="M6.5 3h8L19 7.5V19.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19.5v-15A1.5 1.5 0 0 1 6.5 3Z" fill="currentColor" /><path d="M14 3v5h5" /><path d="M8.5 12.5h7M8.5 16.5h5" stroke="var(--color-on-strong)" /></>;

filledPaths.tools = <><rect x="3.5" y="3.5" width="7" height="7" rx="2" fill="currentColor" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" fill="currentColor" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" /><rect x="13.5" y="13.5" width="7" height="7" rx="2" fill="currentColor" /></>;

const Icon = ({ name, size = 20, strokeWidth = 1.7, filled = false }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">{(filled && filledPaths[name]) || paths[name]}</svg>
);

export default Icon;
