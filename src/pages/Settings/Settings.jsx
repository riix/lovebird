import { Fragment, lazy, Suspense, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import AppShell from '../../components/layout/AppShell.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import DeleteAccountDialog from '../../components/common/DeleteAccountDialog.jsx';
import { NICKNAME_MAX_LENGTH, updateProfileNickname } from '../../services/auth.js';
import { HOUSEHOLD_NAME_MAX_LENGTH, createHouseholdInvite, renameHousehold } from '../../services/household.js';
import Icon from '../../components/layout/Icon.jsx';
import AnniversaryMark from '../../components/anniversary/AnniversaryMark.jsx';
import { Dday } from '../../components/anniversary/AnniversarySheet.jsx';
import AnniversaryEditSheet from '../../components/anniversary/AnniversaryEditSheet.jsx';
import { formatAnniversaryDate, formatCount, formatDaysTogether, formatMonthDay, formatSlashDay, getNextHolidays, getOccurrences, addDays } from '../../utils/anniversary.js';
import { formatWonApprox } from '../../utils/currency.js';
import { localToday } from '../../utils/month.js';
import { resetScreenOrder } from '../../utils/screenOrder.js';
import { friendlyMessage } from '../../utils/errors.js';

const ExportSheet = lazy(() => import('../../components/settings/ExportSheet.jsx'));
const OrderSheet = lazy(() => import('../../components/settings/OrderSheet.jsx'));
const ImportSheet = lazy(() => import('../../components/data/ImportSheet.jsx'));

// 우리 가족 기념일(DESIGN.md 3.18): 두 사람 모두 등록·수정·지우기. 날짜순(1월부터), 다음에 돌아오는 날까지 디데이.
const AnniversarySection = ({ anniversaries, onSave, onDelete }) => {
  const [editing, setEditing] = useState(null); // null | 'new' | 기념일
  const today = localToday();
  const nextOccurrences = Object.fromEntries(getOccurrences(anniversaries, today, addDays(today, 400), { holidays: false })
    .reverse().map((item) => [item.id, item]));
  // 음력 기념일은 올해 양력 날짜도 함께(지났어도 올해 날짜). 음 11·12월은 한 해에 두 번 올 수 있어서 늦은 쪽(올해 음력의 날).
  const year = today.slice(0, 4);
  const thisYearDates = Object.fromEntries(getOccurrences(anniversaries.filter((item) => item.isLunar), `${year}-01-01`, `${year}-12-31`, { holidays: false })
    .map((item) => [item.id, item.date]));
  return (
    <section className="settings-section" id="anniversaries">
      <div className="settings-title">
        <h2>우리 가족 기념일</h2>
        <p>생일·결혼기념일·제사를 등록하면 그 달에 미리 알려드려요.<br />두 사람 모두 보고 고칠 수 있어요.</p>
      </div>
      <div className="anniversary-list">
        {anniversaries.map((item) => {
          const next = nextOccurrences[item.id];
          const lines = [
            [
              formatAnniversaryDate(item),
              thisYearDates[item.id] && `올해 ${formatMonthDay(thisYearDates[item.id])}`,
            ],
            // 디데이, 연도를 적은 기념일이면 다음이 몇 번째인지도
            next ? [<Dday occurrence={next} today={today} />, formatCount(next), formatDaysTogether(next, today)] : [],
          ].map((parts) => parts.filter(Boolean)).filter((parts) => parts.length > 0);
          return (
            <button type="button" className="anniversary-item" key={item.id} onClick={() => setEditing(item)}>
              <AnniversaryMark kind={item.kind} size={36} />
              <span className="anniversary-item-main">
                <b>{item.name}</b>
                {/* 좁은 화면에선 날짜 중간이 아니라 ' · ' 사이에서만 줄을 바꿔요. */}
                {lines.map((parts, line) => (
                  <span key={line}>{parts.map((part, index) => <Fragment key={index}><span>{part}{index < parts.length - 1 && ' ·'}</span> </Fragment>)}</span>
                ))}
              </span>
              {item.expectedAmount > 0 && <small>예상 {formatWonApprox(item.expectedAmount)}</small>}
              <span className="sr-only">수정</span>
              <Icon name="chevronRight" size={16} strokeWidth={2.2} />
            </button>
          );
        })}
        <button type="button" className="anniversary-add" onClick={() => setEditing('new')}><Icon name="plus" size={18} />기념일 추가</button>
      </div>
      {editing && (
        <AnniversaryEditSheet
          anniversary={editing === 'new' ? null : editing}
          onSave={(values) => onSave(editing === 'new' ? null : editing.id, values)}
          onDelete={onDelete}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
};

// 매년 챙기는 날(설날·어버이날 등)을 한꺼번에 켜고 꺼요(DESIGN.md 3.18). 켰을 때만 날 목록이 펼쳐져요. PC에선 가족 기념일 오른쪽 칸.
const HolidayCard = ({ showHolidays, onShowHolidaysChange }) => (
  <div className={`holiday-card${showHolidays ? ' is-open' : ''}`}>
    <label className="repeat-toggle" htmlFor="show-holidays">
      <span>명절 / 데이 기념일 포함하기</span>
      <input id="show-holidays" type="checkbox" role="switch" aria-describedby="show-holidays-hint" checked={showHolidays} onChange={(event) => onShowHolidaysChange(event.target.checked)} />
      <i aria-hidden="true" />
    </label>
    <p className="repeat-hint" id="show-holidays-hint">켜두면 밸런타인데이 등 {showHolidays ? '아래' : '여러'} 날들을 같이 표시해드려요</p>
    <div className="holiday-days-body">
      {/* PC는 한 줄에 하나씩, 휴대폰은 쉼표로 이어 써요(줄은 쉼표 뒤에서만 바뀜). */}
      <ul className="holiday-days">
        {getNextHolidays(localToday()).map((item, index, items) => (
          <li key={item.id}>
            <span className="holiday-day">
              {item.name} <small>({formatSlashDay(item.date)}{item.isLunar && `, 음력 ${item.month}/${item.day}`})</small>
            </span>
            {index < items.length - 1 && <span className="holiday-comma">, </span>}
          </li>
        ))}
      </ul>
    </div>
  </div>
);

const Settings = ({ userEmail, household, me, partner, profilesById = {}, onProfileUpdated, onHouseholdUpdated, onSignOut, onDeleteAccount, onNotify, anniversaries = [], onSaveAnniversary, onDeleteAnniversary, showHolidays, onShowHolidaysChange, expenses = [], onImported }) => {
  // 기념일 시트의 '기념일 관리'로 오면(#anniversaries) 그 섹션으로 내려가요.
  const { hash } = useLocation();
  useEffect(() => {
    if (hash !== '#anniversaries') return undefined;
    const timer = window.setTimeout(() => document.getElementById('anniversaries')?.scrollIntoView({ block: 'start' }), 50);
    return () => window.clearTimeout(timer);
  }, [hash]);
  const [nickname, setNickname] = useState(me?.nickname || '');
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [ordering, setOrdering] = useState(false);
  const [confirmOrder, setConfirmOrder] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState('');
  const [householdName, setHouseholdName] = useState(household?.name || '');
  const [editingHousehold, setEditingHousehold] = useState(false);
  const [savingHousehold, setSavingHousehold] = useState(false);
  const [householdError, setHouseholdError] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [creatingInvite, setCreatingInvite] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    setNickname(me?.nickname || '');
  }, [me?.nickname]);

  const savedNickname = me?.nickname || '사용자';
  const savedHouseholdName = household?.name || '우리의 가계부';

  const saveHouseholdName = async (event) => {
    event.preventDefault();
    const next = householdName.trim();
    if (!next) {
      setHouseholdError('가계부 이름을 입력해 주세요.');
      return;
    }
    if (next === savedHouseholdName) {
      setEditingHousehold(false);
      return;
    }
    setSavingHousehold(true);
    setHouseholdError('');
    try {
      const updated = await renameHousehold(next);
      onHouseholdUpdated(updated);
      setEditingHousehold(false);
      onNotify('가계부 이름을 바꿨어요.');
    } catch (err) {
      setHouseholdError(friendlyMessage(err.message));
    } finally {
      setSavingHousehold(false);
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    const next = nickname.trim();
    if (!next) {
      setProfileError('이름을 입력해 주세요.');
      return;
    }
    setSavingProfile(true);
    setProfileError('');
    try {
      const updated = await updateProfileNickname(me.id, next);
      onProfileUpdated(updated);
      setEditing(false);
      onNotify('이름을 바꿨어요.');
    } catch (err) {
      setProfileError(friendlyMessage(err.message));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateInvite = async () => {
    setCreatingInvite(true);
    try {
      const code = await createHouseholdInvite();
      setInviteCode(code);
      onNotify('초대 코드를 만들었어요. 7일 동안 쓸 수 있어요.');
    } catch (err) {
      onNotify(friendlyMessage(err.message));
    } finally {
      setCreatingInvite(false);
    }
  };

  const copyText = async (text, label) => {
    try {
      await navigator.clipboard.writeText(text);
      onNotify(`${label}를 복사했어요.`);
    } catch {
      onNotify('복사하지 못했어요. 길게 눌러 직접 복사해 주세요.');
    }
  };

  // 파일의 '기록한 사람' 이름. 가계부를 떠난 사람도 프로필이 남아 있으면 그 이름으로.
  const exportNames = Object.fromEntries([
    ...Object.entries(profilesById).map(([id, profile]) => [id, profile?.nickname]),
    ...(me?.id ? [[me.id, savedNickname]] : []),
    ...(partner?.id ? [[partner.id, partner.nickname]] : []),
  ].filter(([, name]) => name));

  const inviteUrl = inviteCode ? `${window.location.origin}/?invite=${inviteCode}` : '';

  return (
    <AppShell household={household} me={me} partner={partner}>
      <div className="dashboard inner-page settings-page">
        <header className="page-header">
          <div>
            <h1>설정</h1>
          </div>
        </header>

        {/* PC(1200px 이상)에선 둘씩 나란히(DESIGN.md 3.11), 그보다 좁으면 위아래 */}
        <div className="settings-pair">
          <section className="settings-section">
            <div className="settings-title">
              <h2>내 프로필</h2>
            </div>
            <div className="profile-card">
              <span className="avatar avatar-me settings-avatar">{savedNickname.slice(0, 1)}</span>
              {editing ? (
                <form className="profile-edit-form" onSubmit={saveProfile}>
                  <label htmlFor="profile-name">이름</label>
                  <input
                    id="profile-name"
                    maxLength={NICKNAME_MAX_LENGTH}
                    placeholder={`${NICKNAME_MAX_LENGTH}자 이내`}
                    autoFocus
                    value={nickname}
                    onChange={(event) => { setNickname(event.target.value); setProfileError(''); }}
                    disabled={savingProfile}
                    aria-invalid={Boolean(profileError)}
                    aria-describedby={profileError ? 'profile-name-error' : undefined}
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
                  {profileError && <p className="form-error" id="profile-name-error" role="alert">{profileError}</p>}
                </form>
              ) : (
                <>
                  <div className="profile-copy">
                    <b>{savedNickname}</b>
                    <span>{userEmail || '내 프로필'}</span>
                  </div>
                  <button className="button-secondary" onClick={() => { setNickname(savedNickname); setProfileError(''); setEditing(true); }}>
                    이름 수정
                  </button>
                </>
              )}
            </div>
          </section>

          <section className="settings-section">
            <div className="settings-title">
              <h2>{partner ? '우리' : '내'} 가계부 이름</h2>
              {partner && <p>이름을 바꾸면 두 사람 모두에게 바뀌어요.</p>}
            </div>
            <div className={`household-card${editingHousehold ? ' is-editing' : ''}`}>
              <div className="household-members">
                <span className="avatar avatar-me">{savedNickname.slice(0, 1)}</span>
                <span className="avatar avatar-partner">{partner ? partner.nickname.slice(0, 1) : '?'}</span>
                <span className="connection-line" />
                {!editingHousehold && (
                  <div>
                    <b>{savedHouseholdName}</b>
                    <small>{partner ? `${savedNickname} · ${partner.nickname}` : '아직 혼자 쓰고 있어요 (상대방을 기다리는 중)'}</small>
                  </div>
                )}
              </div>
              {editingHousehold ? (
                <form className="profile-edit-form household-edit-form" onSubmit={saveHouseholdName}>
                  <label htmlFor="household-name-edit">가계부 이름</label>
                  <input
                    id="household-name-edit"
                    maxLength={HOUSEHOLD_NAME_MAX_LENGTH}
                    placeholder={`${HOUSEHOLD_NAME_MAX_LENGTH}자 이내`}
                    autoFocus
                    value={householdName}
                    onChange={(event) => { setHouseholdName(event.target.value); setHouseholdError(''); }}
                    disabled={savingHousehold}
                    aria-invalid={Boolean(householdError)}
                    aria-describedby={householdError ? 'household-name-error' : undefined}
                  />
                  <div className="profile-edit-actions">
                    <button
                      type="button"
                      className="button-secondary"
                      disabled={savingHousehold}
                      onClick={() => { setHouseholdName(savedHouseholdName); setEditingHousehold(false); }}
                    >
                      취소
                    </button>
                    <button className="button-primary" type="submit" disabled={savingHousehold}>
                      {savingHousehold ? '저장 중…' : '저장'}
                    </button>
                  </div>
                  {householdError && <p className="form-error" id="household-name-error" role="alert">{householdError}</p>}
                </form>
              ) : (
                <div className="household-card-side">
                  {/* 둘이 연결된 건 위 '함께 쓰는 사람 2명'으로 보여요. 상태 표시는 기다리는 중일 때만. */}
                  {!partner && (
                    <span className="connected-status is-waiting">
                      <i /> 대기 중
                    </span>
                  )}
                  <button className="button-secondary" onClick={() => { setHouseholdName(savedHouseholdName); setHouseholdError(''); setEditingHousehold(true); }}>
                    이름 수정
                  </button>
                </div>
              )}
            </div>

            {!partner && (
              <div className="invite-block">
                <div className="invite-row">
                  <div>
                    <b>상대방 초대</b>
                    <p>초대 코드를 만들어 보내면 상대방이 이 가계부에 들어올 수 있어요. 코드는 7일 동안 쓸 수 있어요.</p>
                  </div>
                  <button className="button-secondary" onClick={handleCreateInvite} disabled={creatingInvite}>
                    {creatingInvite ? '만드는 중…' : inviteCode ? '새 코드 만들기' : '초대 코드 만들기'}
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
        </div>

        <div className="settings-pair">
          <AnniversarySection anniversaries={anniversaries} onSave={onSaveAnniversary} onDelete={onDeleteAnniversary} />
          <HolidayCard showHolidays={showHolidays} onShowHolidaysChange={onShowHolidaysChange} />
        </div>

        {/* 길게 눌러 옮긴 대시보드 카드·미니앱 순서를 함께 되돌려요(DESIGN.md 3.27) */}
        <section className="settings-section">
          <div className="settings-title">
            <h2>화면</h2>
            <p>대시보드 카드와 미니앱 아이콘은 길게 눌러 옮길 수 있어요.</p>
          </div>
          <button type="button" className="settings-row" onClick={() => setOrdering(true)}>
            화면 순서 바꾸기
            <Icon name="chevronRight" size={16} strokeWidth={2.2} />
          </button>
          {ordering && <Suspense fallback={null}><OrderSheet onClose={() => setOrdering(false)} /></Suspense>}
          <button type="button" className="settings-row" onClick={() => setConfirmOrder(true)}>
            화면 순서 초기화
            <Icon name="reset" size={16} strokeWidth={2.2} />
          </button>
          {confirmOrder && (
            <ConfirmDialog
              title="화면 순서를 초기화할까요?"
              message="이 기기의 대시보드 카드와 미니앱 순서가 처음 모습으로 돌아가요. 기록은 그대로예요."
              confirmLabel="초기화"
              onCancel={() => setConfirmOrder(false)}
              onConfirm={() => { resetScreenOrder(); setConfirmOrder(false); onNotify('화면 순서를 초기화했어요.'); }}
            />
          )}
        </section>

        <section className="settings-section">
          <div className="settings-title">
            <h2>내 기록 관리</h2>
          </div>
          <div className="settings-row-pair">
            <button type="button" className="settings-row" onClick={() => setExporting(true)}>
              기록 내보내기
              <Icon name="chevronRight" size={16} strokeWidth={2.2} />
            </button>
            <button type="button" className="settings-row" onClick={() => setImporting(true)}>
              파일에서 기록 가져오기
              <Icon name="chevronRight" size={16} strokeWidth={2.2} />
            </button>
          </div>
          {importing && <Suspense fallback={null}><ImportSheet householdId={household?.id} existingExpenses={expenses} onImported={onImported} onClose={() => setImporting(false)} /></Suspense>}
          {exporting && (
            <Suspense fallback={null}>
              <ExportSheet
                householdId={household?.id}
                names={exportNames}
                anniversaryNames={Object.fromEntries(anniversaries.map((item) => [item.id, item.name]))}
                onNotify={onNotify}
                onClose={() => setExporting(false)}
              />
            </Suspense>
          )}
        </section>

        {/* 계정: 눈에 덜 띄게 작은 글자 링크 두 개(DESIGN.md 3.23) */}
        <section className="settings-account" aria-label="계정">
          <button type="button" className="account-link" onClick={() => setConfirmSignOut(true)}>로그아웃</button>
          <span className="account-link-divider" aria-hidden="true" />
          <button type="button" className="account-link" onClick={() => setConfirmDelete(true)}>탈퇴하기</button>
          {confirmSignOut && (
            <ConfirmDialog
              title="로그아웃할까요?"
              message="다시 쓰려면 Google 계정으로 로그인해야 해요."
              confirmLabel="로그아웃"
              onCancel={() => setConfirmSignOut(false)}
              onConfirm={() => { setConfirmSignOut(false); onSignOut(); }}
            />
          )}
          {confirmDelete && (
            <DeleteAccountDialog
              partnerName={partner?.nickname || ''}
              onCancel={() => setConfirmDelete(false)}
              onConfirm={onDeleteAccount}
            />
          )}
        </section>
      </div>
    </AppShell>
  );
};

export default Settings;
