import { useEffect, useRef, useState } from 'react';
import { useBodyScrollLock } from '../../utils/scrollLock.js';
import useFocusReturn from '../../hooks/useFocusReturn.js';
import useFocusTrap from '../../hooks/useFocusTrap.js';

const CONFIRM_WORD = '탈퇴';

// 회원 탈퇴 확인 창(DESIGN.md 3.23). '탈퇴'를 직접 입력해야 버튼이 눌려요.
// 함께 쓰는 가계부면 내 기록을 남길지(기본) 지울지 골라요. 혼자 쓰던 가계부는 가계부째 지워진다고 알려요.
const DeleteAccountDialog = ({ partnerName, onCancel, onConfirm }) => {
  useBodyScrollLock();
  useFocusReturn();
  const dialogRef = useRef(null);
  useFocusTrap(dialogRef);
  const [keepRecords, setKeepRecords] = useState(true);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const cancelRef = useRef(null);
  const cancelLatest = useRef(onCancel);
  cancelLatest.current = busy ? () => {} : onCancel;
  useEffect(() => {
    cancelRef.current?.focus({ preventScroll: true });
    const onKey = (event) => { if (event.key === 'Escape') { event.stopPropagation(); cancelLatest.current(); } };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  const ready = typed.trim() === CONFIRM_WORD && !busy;
  const submit = async (event) => {
    event.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError('');
    try {
      await onConfirm({ keepRecords: partnerName ? keepRecords : false });
    } catch (err) {
      setError(err.message || '탈퇴하지 못했어요. 잠시 뒤 다시 해 주세요.');
      setBusy(false);
    }
  };

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) cancelLatest.current(); }}>
      <form ref={dialogRef} className="confirm-dialog delete-account-dialog" role="alertdialog" aria-modal="true" aria-labelledby="delete-account-title" aria-describedby="delete-account-message" onSubmit={submit}>
        <h2 id="delete-account-title">탈퇴할까요?</h2>
        {partnerName ? (
          <>
            <p id="delete-account-message">내 계정과 Google 로그인 연결이 지워지고, 되돌릴 수 없어요. 내 고정 지출은 꺼지고, 기념일은 가계부에 남아요. {partnerName}님에게는 내가 나갔다고 알려 줘요.</p>
            <fieldset className="delete-account-choice">
              <legend>내가 쓴 기록은</legend>
              <label className={keepRecords ? 'is-on' : ''}>
                <input type="radio" name="keep-records" checked={keepRecords} onChange={() => setKeepRecords(true)} disabled={busy} />
                <span><b>남기기</b><small>&lsquo;탈퇴한 사람&rsquo;으로 남아 살림 합계가 그대로예요.</small></span>
              </label>
              <label className={keepRecords ? '' : 'is-on'}>
                <input type="radio" name="keep-records" checked={!keepRecords} onChange={() => setKeepRecords(false)} disabled={busy} />
                <span><b>지우기</b><small>내가 쓴 지출을 모두 지워요.</small></span>
              </label>
            </fieldset>
          </>
        ) : (
          <p id="delete-account-message">내 계정과 Google 로그인 연결, 이 가계부와 모든 기록이 지워지고, 되돌릴 수 없어요.</p>
        )}
        <label className="delete-account-type" htmlFor="delete-account-word">
          확인을 위해 <b>{CONFIRM_WORD}</b>를 입력해 주세요.
        </label>
        <input
          id="delete-account-word"
          className="text-input"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder={CONFIRM_WORD}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          disabled={busy}
        />
        {error && <p className="delete-account-error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button ref={cancelRef} className="button-secondary" type="button" onClick={onCancel} disabled={busy}>취소</button>
          <button className="button-danger" type="submit" disabled={!ready}>{busy ? '지우는 중…' : '탈퇴하기'}</button>
        </div>
      </form>
    </div>
  );
};

export default DeleteAccountDialog;
