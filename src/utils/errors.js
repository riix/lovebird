// 서버·네트워크 오류를 쉬운 말로 바꿔요. 이미 한국어로 쓴 안내(우리 서비스·DB 함수가 던진 것)는 그대로 둬요.
const NETWORK = /failed to fetch|network|fetch ?error|load failed|timeout|timed out|aborted/i;

export const friendlyMessage = (message = '') => {
  const text = String(message || '');
  if ((typeof navigator !== 'undefined' && navigator.onLine === false) || NETWORK.test(text)) {
    return '인터넷 연결이 불안정해요. 연결을 확인하고 다시 시도해 주세요.';
  }
  if (/[가-힣]/.test(text)) return text;
  if (/jwt|token|expired|not authenticated|unauthorized/i.test(text)) return '로그인 시간이 지났어요. 다시 로그인해 주세요.';
  if (/permission|row-level|policy|forbidden/i.test(text)) return '이 일을 할 수 있는 권한이 없어요.';
  return '잠깐 문제가 생겼어요. 잠시 뒤 다시 시도해 주세요.';
};

export const toAppError = (error) => new Error(friendlyMessage(error?.message));
