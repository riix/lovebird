import { useState } from 'react';
import { NICKNAME_MAX_LENGTH, nicknameLength, signInWithEmail, signInWithGoogle, signUpWithEmail } from '../../services/auth.js';
import BrandMark from '../../components/common/BrandMark.jsx';

const Auth = ({ onNotify }) => {
  const [mode, setMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setInfoMessage('');

    if (!email.trim() || !password) {
      setError('이메일과 비밀번호를 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await signInWithEmail({ email, password });
        onNotify?.('로그인했어요.');
      } else {
        if (!nickname.trim()) {
          setError('상대방에게 보일 닉네임을 입력해 주세요.');
          setSubmitting(false);
          return;
        }
        if (nicknameLength(nickname) > NICKNAME_MAX_LENGTH) {
          setError(`닉네임은 ${NICKNAME_MAX_LENGTH}자 이하로 입력해 주세요.`);
          setSubmitting(false);
          return;
        }
        const data = await signUpWithEmail({ email, password, nickname });
        if (data?.session) {
          onNotify?.('회원가입이 완료되었어요.');
        } else {
          setInfoMessage('확인 메일을 보냈어요. 메일함에서 인증 링크를 누른 뒤 로그인해 주세요.');
          setMode('login');
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      const invite = new URLSearchParams(window.location.search).get('invite')?.trim();
      if (invite) window.sessionStorage.setItem('lovebird_pending_invite', invite);
      await signInWithGoogle();
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
    }
  };

  return (
    <div className="entry-shell">
      <main className="entry-card" aria-labelledby="auth-title">
        <div className="entry-brand">
          <BrandMark />
          <span>커플 가계부 잉꼬</span>
        </div>
        <div className="entry-header">
          <h1 id="auth-title">{mode === 'login' ? '우리의 가계부에 들어가기' : '새 계정 만들기'}</h1>
          <p>각자 지출을 기록하고 한곳에서 차분히 살펴봐요.</p>
        </div>

        <div className="entry-tabs" role="tablist" aria-label="인증 방식 선택">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? 'is-active' : ''}
            onClick={() => { setMode('login'); setError(''); }}
          >
            로그인
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={mode === 'signup' ? 'is-active' : ''}
            onClick={() => { setMode('signup'); setError(''); }}
          >
            회원가입
          </button>
        </div>

        <form className="entry-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <>
              <label className="field-label" htmlFor="auth-nickname">닉네임</label>
              <input
                id="auth-nickname"
                className="text-input"
                maxLength={NICKNAME_MAX_LENGTH}
                placeholder={`상대방에게 보일 이름 (${NICKNAME_MAX_LENGTH}자 이내)`}
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                disabled={submitting}
              />
            </>
          )}

          <label className="field-label" htmlFor="auth-email">이메일</label>
          <input
            id="auth-email"
            className="text-input"
            type="email"
            autoComplete="email"
            placeholder="name@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={submitting}
          />

          <label className="field-label" htmlFor="auth-password">비밀번호</label>
          <input
            id="auth-password"
            className="text-input"
            type="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            placeholder="6자 이상 입력"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
          />

          {error && <p className="form-error" role="alert">{error}</p>}
          {infoMessage && <p className="form-info" role="status">{infoMessage}</p>}

          <button className="button-primary entry-submit" type="submit" disabled={submitting}>
            {submitting ? '잠시만 기다려 주세요…' : mode === 'login' ? '로그인' : '가입하기'}
          </button>
        </form>

        <div className="entry-divider"><span>또는</span></div>

        <button
          type="button"
          className="button-secondary entry-google"
          onClick={handleGoogleLogin}
          disabled={submitting}
        >
          Google로 계속하기
        </button>
      </main>
    </div>
  );
};

export default Auth;
