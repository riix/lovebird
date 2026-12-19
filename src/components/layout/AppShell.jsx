import Icon from './Icon.jsx';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import BrandMark from '../common/BrandMark.jsx';
import useSlidingPill from '../../hooks/useSlidingPill.js';

const navItems = [
  { label: '대시보드', icon: 'home', to: '/' },
  { label: '지출 내역', icon: 'list', to: '/expenses' },
  { label: '미니앱', icon: 'tools', to: '/tools' },
];

// 로고 옆 제목: 위 작은 설명, 아래 큰 '잉꼬'
const BrandText = () => <span className="brand-text"><small>초간단 커플 공유 가계부</small><b>잉꼬</b></span>;

// 하단 메뉴 캡슐: 페이지마다 메뉴를 새로 그리니 직전 위치를 여기 기억해 두고, 거기서 새 탭으로 미끄러져 가요.
const navPillMemory = {};

const AppShell = ({ children, household, me, partner }) => {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { containerRef: navRef, pillRef: navPillRef } = useSlidingPill({ target: 'a.is-active svg, a.is-active span', padX: 14, padY: 6, memory: navPillMemory, deps: [pathname] });
  const myName = me?.nickname || '나';
  const myInitial = myName.slice(0, 1);
  const partnerInitial = partner ? partner.nickname.slice(0, 1) : '?';
  const householdName = household?.name || '우리의 가계부';
  const householdSubtitle = partner ? `${myName} · ${partner.nickname}` : '상대방 초대 대기 중';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <NavLink className="brand" to="/" aria-label="잉꼬 홈"><BrandMark /><BrandText /></NavLink>
        <div className="household-switch">
          <span className="household-avatars"><i>{myInitial}</i><i>{partnerInitial}</i></span>
          <span><b>{householdName}</b><small>{householdSubtitle}</small></span>
          <span className="switch-caret">⌄</span>
        </div>
        <nav className="side-nav" aria-label="주 메뉴">
          <p className="nav-caption">가계부</p>
          {navItems.map((item) => (
            <NavLink key={item.label} end={item.to === '/'} className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`} to={item.to}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
              {item.to === '/' && <span className="nav-dot" />}
            </NavLink>
          ))}
          <p className="nav-caption nav-caption-spaced">관리</p>
          <NavLink className={({ isActive }) => `nav-item${isActive ? ' is-active' : ''}`} to="/settings"><Icon name="settings" /><span>설정</span></NavLink>
        </nav>
        <div className="sidebar-bottom">
          <div className="privacy-note"><span className="privacy-lock">✓</span><span>각자 기록하고<br />서로 편하게 확인해요</span></div>
          <button type="button" className="profile-button" onClick={() => navigate('/settings')}>
            <span className="avatar avatar-me">{myInitial}</span>
            <span><b>{myName}</b><small>개인 설정</small></span>
            <Icon name="dots" size={18} />
          </button>
        </div>
      </aside>
      <main className="main-area">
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
