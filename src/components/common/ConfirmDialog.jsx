import { useEffect, useRef } from 'react';
import { useBodyScrollLock } from '../../utils/scrollLock.js';
import useFocusReturn from '../../hooks/useFocusReturn.js';
import useFocusTrap from '../../hooks/useFocusTrap.js';

// extraLabel·onExtra: 확인 버튼 옆에 하나 더(예: 반복 항목을 지울 때 '이 지출만').
// 열리면 '취소'에 포커스(지우기 같은 동작을 Enter 한 번으로 하지 않게), Esc는 취소, 닫히면 연 버튼으로 포커스가 돌아가요.
const ConfirmDialog = ({ title, message, confirmLabel = '지우기', extraLabel, onExtra, onCancel, onConfirm }) => {
  useBodyScrollLock();
  useFocusReturn();
  const dialogRef = useRef(null);
  useFocusTrap(dialogRef);
  const cancelRef = useRef(null);
  const cancelLatest = useRef(onCancel);
  cancelLatest.current = onCancel;
  useEffect(() => {
    cancelRef.current?.focus({ preventScroll: true });
    const onKey = (event) => { if (event.key === 'Escape') { event.stopPropagation(); cancelLatest.current(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <section ref={dialogRef} className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message">
        <h2 id="confirm-title">{title}</h2><p id="confirm-message">{message}</p>
        <div className="dialog-actions"><button ref={cancelRef} className="button-secondary" type="button" onClick={onCancel}>취소</button>{extraLabel && <button className="button-secondary" type="button" onClick={onExtra}>{extraLabel}</button>}<button className="button-danger" type="button" onClick={onConfirm}>{confirmLabel}</button></div>
      </section>
    </div>
  );
};

export default ConfirmDialog;
