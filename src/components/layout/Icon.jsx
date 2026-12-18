const paths = {
  home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v11h14V9M9 20v-7h6v7" /></>,
  list: <><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3 6h.01M3 12h.01M3 18h.01" /></>,
  chart: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 6-7" /></>,
  // 톱니 6개 외곽선 + 큰 가운데 구멍. 집·목록과 같은 선 굵기, 같은 크기(2.6~21.4)로 맞췄어요.
  settings: <><path d="M9.42 5.28L9.92 2.63L14.08 2.63L14.58 5.28A7.2 7.2 0 0 1 16.53 6.4L19.08 5.51L21.16 9.11L19.11 10.87A7.2 7.2 0 0 1 19.11 13.13L21.16 14.89L19.08 18.49L16.53 17.6A7.2 7.2 0 0 1 14.58 18.72L14.08 21.37L9.92 21.37L9.42 18.72A7.2 7.2 0 0 1 7.47 17.6L4.92 18.49L2.84 14.89L4.89 13.13A7.2 7.2 0 0 1 4.89 10.87L2.84 9.11L4.92 5.51L7.47 6.4A7.2 7.2 0 0 1 9.42 5.28Z" /><circle cx="12" cy="12" r="3.2" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  arrow: <><path d="M5 12h14M13 6l6 6-6 6" /></>,
  chevronLeft: <><path d="m15 6-6 6 6 6" /></>,
  chevronRight: <><path d="m9 6 6 6-6 6" /></>,
  chevronUp: <><path d="m6 15 6-6 6 6" /></>,
  chevronDown: <><path d="m6 9 6 6 6-6" /></>,
  caretDown: <><path d="M6 9h12l-6 7z" fill="currentColor" /></>,
  close: <><path d="M6 6l12 12M18 6 6 18" /></>,
  check: <><path d="m5 12.5 4.5 4.5L19 7" /></>,
  bars: <><path d="M6 19v-6M12 19V9M18 19V5" /></>,
  trendUp: <><path d="m3 17 6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  trendDown: <><path d="m3 7 6 6 4-4 8 8" /><path d="M15 17h6v-6" /></>,
  repeat: <><path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" /><path d="M4 3v5h5" /><path d="M4 13a8 8 0 0 0 14.5 4.5L20 16" /><path d="M20 21v-5h-5" /></>,
  dots: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
};

// 채운 모양(하단 메뉴의 지금 탭, DESIGN.md 3.12): 외곽선과 같은 틀·같은 선 굵기에 안쪽만 채워요.
// 집은 문, 톱니바퀴는 가운데 구멍을 비우고(evenodd), 목록은 점을 키우고 줄을 굵게 해요.
const filledPaths = {
  home: <><path d="M5 9.5 12 3.6l7 5.9V20h-4.6v-7H9.6v7H5Z" fill="currentColor" /><path d="m3 10 9-7 9 7" /></>,
  list: <><path d="M8.5 6h12.5M8.5 12h12.5M8.5 18h12.5" strokeWidth="2.6" /><circle cx="3.6" cy="6" r="1.7" fill="currentColor" stroke="none" /><circle cx="3.6" cy="12" r="1.7" fill="currentColor" stroke="none" /><circle cx="3.6" cy="18" r="1.7" fill="currentColor" stroke="none" /></>,
  settings: <><path fillRule="evenodd" fill="currentColor" d="M9.42 5.28L9.92 2.63L14.08 2.63L14.58 5.28A7.2 7.2 0 0 1 16.53 6.4L19.08 5.51L21.16 9.11L19.11 10.87A7.2 7.2 0 0 1 19.11 13.13L21.16 14.89L19.08 18.49L16.53 17.6A7.2 7.2 0 0 1 14.58 18.72L14.08 21.37L9.92 21.37L9.42 18.72A7.2 7.2 0 0 1 7.47 17.6L4.92 18.49L2.84 14.89L4.89 13.13A7.2 7.2 0 0 1 4.89 10.87L2.84 9.11L4.92 5.51L7.47 6.4A7.2 7.2 0 0 1 9.42 5.28Z M12 8.8a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4Z" /></>,
};

const Icon = ({ name, size = 20, strokeWidth = 1.7, filled = false }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">{(filled && filledPaths[name]) || paths[name]}</svg>
);

export default Icon;
