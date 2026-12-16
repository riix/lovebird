// 인뷰 효과의 트리거 기준선: 하단 툴바(모바일 하단 메뉴)가 보이면 툴바 위쪽 선, 없으면 화면 하단.
// extraRatio만큼(화면 높이 비율) 기준선을 더 위로 올려요.
export const getRevealRootMargin = (extraRatio = 0) => {
  const nav = document.querySelector('.mobile-nav');
  const navHeight = nav && getComputedStyle(nav).display !== 'none' ? nav.getBoundingClientRect().height : 0;
  const bottom = Math.round(navHeight + window.innerHeight * extraRatio);
  return `0px 0px -${bottom}px 0px`;
};
