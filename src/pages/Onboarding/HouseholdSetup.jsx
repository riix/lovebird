import { useState } from 'react';
import { HOUSEHOLD_NAME_MAX_LENGTH, acceptHouseholdInvite, createHousehold } from '../../services/household.js';
import { signOut } from '../../services/auth.js';
import BrandMark from '../../components/common/BrandMark.jsx';
import BrandText from '../../components/common/BrandText.jsx';
import useSlidingPill from '../../hooks/useSlidingPill.js';
import { friendlyMessage } from '../../utils/errors.js';
import { onRovingKeyDown, rovingTabIndex } from '../../utils/rovingFocus.js';

const PENDING_INVITE_KEY = 'lovebird_pending_invite';

const getInitialInviteCode = () => {
  const params = new URLSearchParams(window.location.search);
  const fromQuery = (params.get('invite') || '').trim();
  if (fromQuery) return fromQuery;
  return (window.sessionStorage.getItem(PENDING_INVITE_KEY) || '').trim();
};

const HouseholdSetup = ({ profile, initialError = '', onConnected, onNotify }) => {
  const initialInvite = getInitialInviteCode();
  const [tab, setTab] = useState(initialInvite ? 'join' : 'create');
  const [householdName, setHouseholdName] = useState('우리의 가계부');
  const [inviteCode, setInviteCode] = useState(initialInvite);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(initialError);
  const { containerRef: tabsRef, pillRef } = useSlidingPill({ target: '.is-active', deps: [tab] });

  const handleCreate = async (event) => {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await createHousehold(householdName);
      window.sessionStorage.removeItem(PENDING_INVITE_KEY);
      if (window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      onNotify?.('새 가계부를 만들었어요.');
      await onConnected();
    } catch (err) {
      setError(friendlyMessage(err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (event) => {
    event.preventDefault();
    setError('');
    const code = inviteCode.trim();
    if (!code) {
      setError('상대방에게 받은 32자리 초대 코드를 입력해 주세요.');
      return;
    }
    setSubmitting(true);
    try {
      await acceptHouseholdInvite(code);
      window.sessionStorage.removeItem(PENDING_INVITE_KEY);
      if (window.location.search) {
        window.history.replaceState({}, '', window.location.pathname);
      }
      onNotify?.('가계부에 들어왔어요.');
      await onConnected();
    } catch (err) {
      setError(friendlyMessage(err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (err) {
      setError(friendlyMessage(err.message));
    }
  };

  return (
    <div className="entry-shell">
      <main className="entry-card" aria-labelledby="setup-title">
        <div className="entry-brand">
          <BrandMark />
          <BrandText />
        </div>
        <div className="entry-header">
          <h1 id="setup-title">{profile?.nickname || '사용자'}님, 가계부를 연결할까요?</h1>
          <p>새 가계부를 만들거나, 상대방에게 받은 초대 코드로 들어갈 수 있어요.</p>
        </div>

        <div className="period-tabs entry-tabs" role="tablist" aria-label="가계부 연결 방식" ref={tabsRef} onKeyDown={onRovingKeyDown}>
          <span className="tab-pill" ref={pillRef} aria-hidden="true" />
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'create'}
            tabIndex={rovingTabIndex(tab === 'create')}
            className={tab === 'create' ? 'is-active' : ''}
            onClick={() => { setTab('create'); setError(''); }}
          >
            새 가계부 만들기
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'join'}
            tabIndex={rovingTabIndex(tab === 'join')}
            className={tab === 'join' ? 'is-active' : ''}
            onClick={() => { setTab('join'); setError(''); }}
          >
            초대 코드로 참여
          </button>
        </div>

        {tab === 'create' ? (
          <form className="entry-form" onSubmit={handleCreate}>
            <label className="field-label" htmlFor="household-name">가계부 이름</label>
            <input
              id="household-name"
              className="text-input"
              maxLength={HOUSEHOLD_NAME_MAX_LENGTH}
              placeholder="예: 우리의 가계부"
              value={householdName}
              onChange={(event) => setHouseholdName(event.target.value)}
              disabled={submitting}
            />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button-primary entry-submit" type="submit" disabled={submitting}>
              {submitting ? '만드는 중…' : '가계부 시작하기'}
            </button>
          </form>
        ) : (
          <form className="entry-form" onSubmit={handleJoin}>
            <label className="field-label" htmlFor="invite-code">초대 코드</label>
            <input
              id="invite-code"
              className="text-input"
              placeholder="상대방에게 받은 32자리 코드 입력"
              value={inviteCode}
              onChange={(event) => setInviteCode(event.target.value)}
              disabled={submitting}
            />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="button-primary entry-submit" type="submit" disabled={submitting}>
              {submitting ? '연결 중…' : '초대 코드로 들어가기'}
            </button>
          </form>
        )}

        <div className="entry-footer">
          <button type="button" className="text-link" onClick={handleSignOut}>
            다른 계정으로 로그인하기
          </button>
        </div>
      </main>
    </div>
  );
};

export default HouseholdSetup;
