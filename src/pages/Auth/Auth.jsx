import { useState } from 'react';
import { signInWithGoogle } from '../../services/auth.js';
import { friendlyMessage } from '../../utils/errors.js';

// 가입과 로그인은 소셜 로그인으로만 받습니다.
const Auth = () => {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleGoogleLogin = async () => {
    setError('');
    setSubmitting(true);
    try {
      const invite = new URLSearchParams(window.location.search).get('invite')?.trim();
      if (invite) window.sessionStorage.setItem('lovebird_pending_invite', invite);
      await signInWithGoogle();
    } catch (err) {
      setError(friendlyMessage(err.message));
      setSubmitting(false);
    }
  };

  return (
    <div className="entry-shell">
      <main className="entry-card" aria-labelledby="auth-title">
        <div className="entry-logo">
          <img src="/brand/logo-horizontal.webp" alt="Lovebird" width="442" height="129" />
          <span>함께 살림하기 커플 가계부 잉꼬</span>
        </div>
        <div className="entry-header">
          <h1 id="auth-title">우리의 가계부에 들어가기</h1>
          <p>둘이 쓴 돈을 함께 적고 함께 봐요.</p>
        </div>

        <button
          type="button"
          className="button-primary entry-google"
          onClick={handleGoogleLogin}
          disabled={submitting}
        >
          {submitting ? '잠시만 기다려 주세요…' : 'Google로 계속하기'}
        </button>

        {error && <p className="form-error" role="alert">{error}</p>}
      </main>
    </div>
  );
};

export default Auth;
