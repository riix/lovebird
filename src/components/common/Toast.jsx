import { useEffect, useState } from 'react';

const LEAVE_MS = 200; // CSS toast-out과 같게

// 알림: 아래에서 올라와 나타나고, 사라질 땐 같은 길(아래)로 내려가요.
// 화면 읽기는 문구가 들어오기 전부터 있던 칸만 믿고 읽을 수 있어서, 읽어 줄 칸을 늘 두고 보이는 알림은 따로 그려요.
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
  return (
    <>
      <span className="sr-only toast-status" role="status">{message}</span>
      {shown && <div className={`toast${leaving ? ' is-leaving' : ''}`} aria-hidden="true">{shown}</div>}
    </>
  );
};

export default Toast;
