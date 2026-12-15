import { useEffect, useState } from 'react';
import AppShell from '../../components/layout/AppShell.jsx';
import { NICKNAME_MAX_LENGTH, updateProfileNickname } from '../../services/auth.js';
import { createHouseholdInvite } from '../../services/household.js';

const Settings = ({ userEmail, household, me, partner, onProfileUpdated, onSignOut, onNotify }) => {
  const [nickname, setNickname] = useState(me?.nickname || '');
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [inviteCode, setInviteCode] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);

  useEffect(() => {
    setNickname(me?.nickname || '');
  }, [me?.nickname]);

  const savedNickname = me?.nickname || '사용자';

  const saveProfile = async (event) => {
    event.preventDefault();
    const next = nickname.trim();
    if (!next) {
      onNotify('닉네임을 입력해 주세요.');
      return;
    }
    setSavingProfile(true);
    try {
      const updated = await updateProfileNickname(me.id, next);
      onProfileUpdated(updated);
      setEditing(false);
      onNotify('프로필을 저장했어요.');
    } catch (err) {
      onNotify(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateInvite = async () => {
    setCreatingInvite(true);
    try {
      const code = await createHouseholdInvite();
      setInviteCode(code);
      onNotify('7일간 유효한 초대 코드를 만들었어요.');
    } catch (err) {
      onNotify(err.message);
    } finally {
      setCreatingInvite(false);
    }
  };

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label}를 복사했어요.`);
    } catch {
      onNotify('복사에 실패했어요. 직접 선택해서 복사해 주세요.');
    }
  };

  const inviteUrl = inviteCode ? `${window.location.origin}/?invite=${inviteCode}` : '';

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page settings-page">
        <header className="page-header">
          <div>
            <div className="eyebrow"><span className="live-dot" /> 나와 우리의 정보</div>
            <h1>설정</h1>
            <p>함께 쓰는 가계부와 내 프로필을 관리해요.</p>
          </div>
        </header>

        <section className="settings-section">
          <div className="settings-title">
            <h2>내 프로필</h2>
            <p>상대방에게 표시되는 이름이에요.</p>
          </div>
          <div className="profile-card">
            <span className="avatar avatar-me settings-avatar">{savedNickname.slice(0, 1)}</span>
            {editing ? (
              <form className="profile-edit-form" onSubmit={saveProfile}>
                <label htmlFor="profile-name">닉네임</label>
                <input
                  id="profile-name"
                  maxLength={NICKNAME_MAX_LENGTH}
                  placeholder={`${NICKNAME_MAX_LENGTH}자 이내`}
                  autoFocus
                  value={nickname}
                  onChange={(event) => setNickname(event.target.value)}
                  disabled={savingProfile}
                />
                <div className="profile-edit-actions">
                  <button
                    type="button"
                    className="button-secondary"
                    disabled={savingProfile}
                    onClick={() => { setNickname(savedNickname); setEditing(false); }}
                  >
                    취소
                  </button>
                  <button className="button-primary" type="submit" disabled={savingProfile}>
                    {savingProfile ? '저장 중…' : '저장'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="profile-copy">
                  <b>{savedNickname}</b>
                  <span>{userEmail || '내 프로필'}</span>
                </div>
                <button className="button-secondary" onClick={() => { setNickname(savedNickname); setEditing(true); }}>
                  이름 수정
                </button>
              </>
            )}
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-title">
            <h2>우리의 가계부</h2>
            <p>두 사람이 각자 기록하고 함께 살펴봅니다.</p>
          </div>
          <div className="household-card">
            <div className="household-members">
              <span className="avatar avatar-me">{savedNickname.slice(0, 1)}</span>
              <span className="avatar avatar-partner">{partner ? partner.nickname.slice(0, 1) : '?'}</span>
              <span className="connection-line" />
              <div>
                <b>{household?.name || '우리의 가계부'}</b>
                <small>{partner ? `연결된 구성원 2명 (${savedNickname} · ${partner.nickname})` : '연결된 구성원 1명 (상대방 대기 중)'}</small>
              </div>
            </div>
            <span className={`connected-status${partner ? '' : ' is-waiting'}`}>
              <i /> {partner ? '연결됨' : '대기 중'}
            </span>
          </div>

          {!partner && (
            <div className="invite-block">
              <div className="invite-row">
                <div>
                  <b>상대방 초대</b>
                  <p>초대 코드를 만들어 전달하면 상대방이 가계부에 참여할 수 있어요. (7일 유효)</p>
                </div>
                <button className="button-secondary" onClick={handleCreateInvite} disabled={creatingInvite}>
                  {creatingInvite ? '발급 중…' : inviteCode ? '새 코드 발급' : '초대 코드 발급'}
                </button>
              </div>
              {inviteCode && (
                <div className="invite-code-box">
                  <div className="invite-code-value">
                    <span>초대 코드</span>
                    <code>{inviteCode}</code>
                  </div>
                  <div className="invite-code-actions">
                    <button type="button" className="button-secondary compact-button" onClick={() => copyText(inviteCode, '초대 코드')}>
                      코드 복사
                    </button>
                    <button type="button" className="button-primary compact-button" onClick={() => copyText(inviteUrl, '초대 링크')}>
                      링크 복사
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        <section className="settings-section settings-account">
          <div className="settings-title">
            <h2>계정</h2>
            <p>{userEmail ? `${userEmail} 계정으로 로그인되어 있어요.` : '현재 계정을 관리합니다.'}</p>
          </div>
          <button className="logout-button" onClick={onSignOut}>
            로그아웃 <span>→</span>
          </button>
        </section>

        <footer className="dashboard-footer">
          <span>잉꼬는 공동 예산이나 정산을 관리하지 않아요.</span>
          <span>각자의 지출만 기록합니다.</span>
        </footer>
      </div>
    </AppShell>
  );
};

export default Settings;
