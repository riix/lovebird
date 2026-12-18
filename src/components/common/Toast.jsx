import { useEffect, useState } from 'react';

const LEAVE_MS = 200; // CSS toast-out과 같게

// 알림: 아래에서 올라와 나타나고, 사라질 땐 같은 길(아래)로 내려가요.
const Toast = ({ message }) => {
  const [shown, setShown] = useState(message);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (message) { setShown(message); setLeaving(false); return undefined; }
    if (!shown) return undefined;
    setLeaving(true);
    const timer = window.setTimeout(() => { setShown(''); setLeaving(false); }, LEAVE_MS);
    return () => window.clearTimeout(timer);
  }, [message]); // eslint-disable-line react-hooks/exhaustive-deps
  return shown ? <div className={`toast${leaving ? ' is-leaving' : ''}`} role="status" aria-live="polite">{shown}</div> : null;
};

export default Toast;
