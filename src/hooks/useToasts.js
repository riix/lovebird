import { useCallback, useRef, useState } from 'react';

export const TOAST_LEAVE_MS = 440; // layout.less의 옅어지기(.18초) + 자리 접기(.24초)보다 조금 길게

// 알림 줄(DESIGN.md 3.36): 뜬 순서대로 쌓아 둬요. 언제 닫을지는 Toast가 정하고, 여기선 넣고 빼기만 해요.
// 닫힌 알림은 사라지는 효과가 끝날 때까지 leaving으로 남아 있어요.
const useToasts = () => {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);

  const notify = useCallback((message) => {
    if (!message) return;
    nextId.current += 1;
    const id = nextId.current;
    // 긴 문구는 읽을 만큼 더
    setToasts((current) => [...current, { id, message, leaving: false, until: Date.now() + Math.max(2800, message.length * 110) }]);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)));
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), TOAST_LEAVE_MS);
  }, []);

  return { toasts, notify, dismissToast };
};

export default useToasts;
