import { useState } from 'react';
import { signInWithEmail, signInWithGoogle } from '../../services/auth.js';
import BrandMark from '../../components/common/BrandMark.jsx';

// 새 계정은 소셜 로그인으로만 만듭니다. 이메일은 기존에 가입한 계정의 로그인만 받습니다.
const Auth = ({ onNotify }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('이메일과 비밀번호를 입력해 주세요.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmail({ email, password });
      onNotify?.('로그인했어요.');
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
          <h1 id="auth-title">우리의 가계부에 들어가기</h1>
          <p>각자 지출을 기록하고 한곳에서 차분히 살펴봐요.</p>
        </div>

        <button
          type="button"
          className="button-primary entry-google"
          onClick={handleGoogleLogin}
          disabled={submitting}
        >
          Google로 계속하기
        </button>

        <div className="entry-divider"><span>기존 이메일 계정으로 로그인</span></div>

        <form className="entry-form" onSubmit={handleSubmit}>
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
            autoComplete="current-password"
            placeholder="비밀번호"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={submitting}
          />

          {error && <p className="form-error" role="alert">{error}</p>}

          <button className="button-secondary entry-submit" type="submit" disabled={submitting}>
            {submitting ? '잠시만 기다려 주세요…' : '이메일로 로그인'}
          </button>
        </form>
      </main>
    </div>
  );
};

export default Auth;
