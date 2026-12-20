import { useState } from 'react';
import BrandMark from '../../components/common/BrandMark.jsx';
import BrandText from '../../components/common/BrandText.jsx';
import { signOut } from '../../services/auth.js';

// 가계부를 불러오다 실패했을 때(네트워크 등). 연결 화면을 보여주면 가계부가 사라진 줄 알고
// 새로 만들 수 있어서, 대신 이유와 '다시 시도'를 보여줘요.
const LoadError = ({ message, onRetry }) => {
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    setRetrying(true);
    try { await onRetry(); } finally { setRetrying(false); }
  };
  return (
    <div className="entry-shell">
      <main className="entry-card" aria-labelledby="load-error-title">
        <div className="entry-brand">
          <BrandMark />
          <BrandText />
        </div>
        <div className="entry-header">
          <h1 id="load-error-title">가계부를 불러오지 못했어요</h1>
          <p>{message || '잠깐 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.'}<br />기록한 내용은 그대로 있어요.</p>
        </div>
        <button className="button-primary entry-submit" type="button" onClick={retry} disabled={retrying}>
          {retrying ? '불러오는 중…' : '다시 시도'}
        </button>
        <div className="entry-footer">
          <button type="button" className="text-link" onClick={() => signOut().catch(() => {})}>다른 계정으로 로그인하기</button>
        </div>
      </main>
    </div>
  );
};

export default LoadError;
