import { useEffect, useRef } from 'react';
import Icon from './Icon.jsx';
import { NavLink, useLocation } from 'react-router-dom';
import BrandMark from '../common/BrandMark.jsx';
import BrandText from '../common/BrandText.jsx';
import useSlidingPill from '../../hooks/useSlidingPill.js';
import { focusStatic } from '../../hooks/useFocusReturn.js';

const navItems = [
  { label: '대시보드', icon: 'home', to: '/' },
  { label: '지출 내역', icon: 'list', to: '/expenses' },
  { label: '미니앱', icon: 'tools', to: '/tools' },
];

// 로고 옆 제목: 위 작은 설명, 아래 큰 '잉꼬'

// 하단 메뉴 캡슐: 페이지마다 메뉴를 새로 그리니 직전 위치를 여기 기억해 두고, 거기서 새 탭으로 미끄러져 가요.
const navPillMemory = {};

// 브라우저 탭 제목(DESIGN.md 4). 대시보드는 앱 이름 그대로.
const APP_TITLE = document.title;
const PAGE_TITLES = {
  '/expenses': '지출 내역', '/settings': '설정', '/tools': '미니앱',
  '/tools/calculator': '계산기', '/tools/split': '회비 계산기', '/tools/ladder': '사다리타기',
};
let shownPath = null; // 직전에 보던 화면

const AppShell = ({ children, household, me, partner, onAddExpense }) => {
  const { pathname } = useLocation();
  const { containerRef: navRef, pillRef: navPillRef } = useSlidingPill({ target: 'a.is-active svg, a.is-active span', padX: 16, padY: 4, memory: navPillMemory, deps: [pathname] });
  // 화면을 옮기면 탭 제목을 바꾸고 포커스를 새 화면 제목으로 옮겨요(화면 읽기가 어디인지 읽고, Tab은 본문부터). 처음 열 때는 그대로.
  const mainRef = useRef(null);
  const focusTitle = () => focusStatic(mainRef.current?.querySelector('h1'));
  useEffect(() => {
    document.title = PAGE_TITLES[pathname] ? `${PAGE_TITLES[pathname]} - 잉꼬` : APP_TITLE;
    if (shownPath && shownPath !== pathname) focusTitle();
    shownPath = pathname;
    return () => { document.title = APP_TITLE; };
  }, [pathname]);
  const myName = me?.nickname || '나';
  const myInitial = myName.slice(0, 1);
  const partnerInitial = partner ? partner.nickname.slice(0, 1) : '?';
  const householdName = household?.name || '우리의 가계부';
  const householdSubtitle = partner ? `${myName} · ${partner.nickname}` : '상대방 초대 대기 중';

  return (
    <div className="app-shell">
      {/* Tab을 처음 누를 때만 보여요 */}
      <button type="button" className="skip-link" onClick={() => { focusTitle(); window.scrollTo(0, 0); }}>본문으로 건너뛰기</button>
      <aside className="sidebar">
        <NavLink className="brand" to="/" aria-label="잉꼬 홈"><BrandMark /><BrandText /></NavLink>
        <div className="household-switch">
          <span className="household-avatars"><i>{myInitial}</i><i>{partnerInitial}</i></span>
          <span><b>{householdName}</b><small>{householdSubtitle}</small></span>
        </div>
        <nav className="side-nav" aria-label="주 메뉴">
          {navItems.map((item) => (
            <NavLink key={item.label} end={item.to === '/'} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`} to={item.to}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
          {/* 오른쪽 아래 떠 있는 버튼과 같은 일을 해요(12/24 사용자: 둘 다 두기) */}
          {onAddExpense && <button type="button" className="button-primary sidebar-add" onClick={() => onAddExpense()}><Icon name="plus" size={18} />지출 추가하기</button>}
          {/* 설정은 기록 메뉴와 떼어 사이드바 맨 아래 */}
          <NavLink className={({ isActive }) => `nav-item nav-item-bottom${isActive ? ' is-active' : ''}`} to="/settings"><Icon name="settings" /><span>설정</span></NavLink>
        </nav>
      </aside>
      <main className="main-area" ref={mainRef}>
        <header className="mobile-header">
          <NavLink className="brand" to="/" aria-label="잉꼬 홈"><BrandMark /><BrandText /></NavLink>
          <span className="mobile-header-end">
            <span className="household-mini"><i>{myInitial}</i><i>{partnerInitial}</i></span>
            {/* 설정은 하단 메뉴 대신 머리 오른쪽 끝 톱니바퀴(DESIGN.md 3.4) */}
            <NavLink className={({ isActive }) => `header-settings${isActive ? ' is-active' : ''}`} to="/settings" aria-label="설정">{({ isActive }) => <Icon name="settings" size={24} filled={isActive} />}</NavLink>
          </span>
        </header>
        {children}
      </main>
      <nav className="mobile-nav" aria-label="모바일 메뉴" ref={navRef}>
        <span className="tab-pill" ref={navPillRef} aria-hidden="true" />
        {navItems.map((item) => <NavLink key={item.label} end={item.to === '/'} className={({ isActive }) => (isActive ? 'is-active' : undefined)} to={item.to}>{({ isActive }) => <><Icon name={item.icon} size={26} filled={isActive} /><span>{item.label}</span></>}</NavLink>)}
      </nav>
    </div>
  );
};

export default AppShell;
