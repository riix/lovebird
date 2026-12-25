import { useEffect, useRef } from 'react';
import Icon from '../layout/Icon.jsx';

const MAX_TOASTS = 3; // 한 번에 보이는 개수
const STAGGER_MS = 600; // 앞 알림이 사라지고 다음 알림이 사라지기까지 적어도 이만큼
const RECHECK_MS = 800; // 마우스를 올려 두었거나 키보드로 고른 동안 다시 확인하는 간격

// 알림(DESIGN.md 3.36): 새 알림이 아래에서 올라오며 먼저 뜬 것을 한 칸씩 밀어 올리고, 먼저 뜬 것부터 사라져요.
// 화면 읽기는 문구가 들어오기 전부터 있던 칸만 믿고 읽을 수 있어서, 읽어 줄 칸을 늘 두고 보이는 문구는 읽지 않게 해요.
const Toast = ({ toasts, onDismiss }) => {
  const stackRef = useRef(null);
  const lastLeftAt = useRef(0);
  const live = toasts.filter((toast) => !toast.leaving);
  const oldest = live[0];
  const isFull = live.length > MAX_TOASTS;

  useEffect(() => {
    if (!oldest) return undefined;
    const leave = () => { lastLeftAt.current = Date.now(); onDismiss(oldest.id); };
    if (isFull) { leave(); return undefined; }
    let timer = 0;
    // 읽거나 ✕를 누르려는 중이면 기다려요. 손가락은 떼고 나서도 :hover가 남을 수 있어 마우스만 봐요.
    const isHeld = () => {
      const stack = stackRef.current;
      return Boolean(stack && ((window.matchMedia('(hover: hover)').matches && stack.matches(':hover')) || stack.querySelector(':focus-visible')));
    };
    const check = () => { if (isHeld()) timer = window.setTimeout(check, RECHECK_MS); else leave(); };
    timer = window.setTimeout(check, Math.max(oldest.until, lastLeftAt.current + STAGGER_MS) - Date.now());
    return () => window.clearTimeout(timer);
  }, [oldest?.id, isFull, onDismiss]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = (event, id) => {
    // 키보드로 닫으면 남은 알림의 ✕로 포커스를 옮겨 이어서 닫을 수 있어요.
    if (event.currentTarget.matches(':focus-visible')) {
      [...stackRef.current.querySelectorAll('.toast:not(.is-leaving) .toast-close')].find((button) => button !== event.currentTarget)?.focus();
    }
    onDismiss(id);
  };

  return (
    <>
      <div className="sr-only toast-status" role="status" aria-atomic="false">
        {live.map(({ id, message }) => <p key={id}>{message}</p>)}
      </div>
      {toasts.length > 0 && (
        <div className="toast-stack" ref={stackRef}>
          {toasts.map(({ id, message, leaving }) => (
            <div key={id} className={`toast-slot${leaving ? ' is-leaving' : ''}`}>
              <div className="toast-slot-inner">
                <div className={`toast${leaving ? ' is-leaving' : ''}`}>
                  <span aria-hidden="true">{message}</span>
                  {/* 마우스·손가락으로 누를 땐 적던 칸의 포커스(휴대폰 키보드)를 뺏지 않아요. */}
                  <button type="button" className="toast-close" aria-label={`알림 닫기: ${message}`} disabled={leaving} onMouseDown={(event) => event.preventDefault()} onClick={(event) => close(event, id)}>
                    <Icon name="close" size={14} strokeWidth={2.4} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
};

export default Toast;
