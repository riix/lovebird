import { useEffect } from 'react';

// 미니앱에 적던 내용(DESIGN.md 3.19): 다른 화면으로 나가면 지워요.
// 다른 앱에 다녀오는 사이 휴대폰이 화면을 새로 불러와도 이어지도록, 그 화면에 있는 동안만 sessionStorage에 둬요.
export const readToolDraft = (key) => {
  try { return JSON.parse(window.sessionStorage.getItem(key)); } catch { return null; }
};

const useToolDraft = (key, value) => {
  useEffect(() => {
    try { window.localStorage.removeItem(key); } catch { /* 무시 */ } // 예전에 기기에 계속 저장하던 내용
    return () => { try { window.sessionStorage.removeItem(key); } catch { /* 무시 */ } };
  }, [key]);
  useEffect(() => {
    try { window.sessionStorage.setItem(key, JSON.stringify(value)); } catch { /* 무시 */ }
  }, [key, value]);
};

export default useToolDraft;
