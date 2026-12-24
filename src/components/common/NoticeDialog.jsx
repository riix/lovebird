import { useEffect, useRef } from 'react';
import { useBodyScrollLock } from '../../utils/scrollLock.js';
import useFocusTrap from '../../hooks/useFocusTrap.js';

// 버튼 하나짜리 알림 창(예: 상대방이 가계부를 나갔어요). Esc나 바깥을 눌러도 닫혀요.
const NoticeDialog = ({ title, message, buttonLabel = '확인', onClose }) => {
  useBodyScrollLock();
  const dialogRef = useRef(null);
  useFocusTrap(dialogRef);
  const buttonRef = useRef(null);
  const closeLatest = useRef(onClose);
  closeLatest.current = onClose;
  useEffect(() => {
    buttonRef.current?.focus({ preventScroll: true });
    const onKey = (event) => { if (event.key === 'Escape') { event.stopPropagation(); closeLatest.current(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={dialogRef} className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="notice-title" aria-describedby="notice-message">
        <h2 id="notice-title">{title}</h2><p id="notice-message">{message}</p>
        <div className="dialog-actions"><button ref={buttonRef} className="button-primary" type="button" onClick={onClose}>{buttonLabel}</button></div>
      </section>
    </div>
  );
};

export default NoticeDialog;
