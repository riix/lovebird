import { useBodyScrollLock } from '../../utils/scrollLock.js';

// extraLabel·onExtra: 확인 버튼 옆에 하나 더(예: 반복 항목 삭제의 '이 지출만').
const ConfirmDialog = ({ title, message, confirmLabel = '삭제하기', extraLabel, onExtra, onCancel, onConfirm }) => {
  useBodyScrollLock();
  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <section className="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
        <h2 id="confirm-title">{title}</h2><p>{message}</p>
        <div className="dialog-actions"><button className="button-secondary" type="button" onClick={onCancel}>취소</button>{extraLabel && <button className="button-secondary" type="button" onClick={onExtra}>{extraLabel}</button>}<button className="button-danger" type="button" onClick={onConfirm}>{confirmLabel}</button></div>
      </section>
    </div>
  );
};

export default ConfirmDialog;
