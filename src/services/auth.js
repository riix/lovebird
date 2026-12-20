import { requireSupabase, supabase } from '../lib/supabase.js';
import { toAppError } from '../utils/errors.js';

const translateAuthError = (error) => {
  const message = error?.message || '';
  return message || '로그인하다가 문제가 생겼어요. 다시 시도해 주세요.';
};

export const getSession = async () => {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error(translateAuthError(error));
  return data.session;
};

export const onAuthStateChange = (callback) => {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    callback(event, session);
  });
  return () => data.subscription.unsubscribe();
};

export const NICKNAME_MAX_LENGTH = 8;

// 한글 한 글자도, 이모지 하나도 1자로 셉니다.
const nicknameLength = (value) => Array.from(value.trim()).length;

export const signInWithGoogle = async () => {
  const client = requireSupabase();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: window.location.origin,
    },
  });
  if (error) throw new Error(translateAuthError(error));
};

export const signOut = async () => {
  const client = requireSupabase();
  const { error } = await client.auth.signOut();
  if (error) throw new Error(translateAuthError(error));
};

export const updateProfileNickname = async (userId, nickname) => {
  const client = requireSupabase();
  const next = nickname.trim();
  if (!next || nicknameLength(next) > NICKNAME_MAX_LENGTH) {
    throw new Error(`이름은 1~${NICKNAME_MAX_LENGTH}자로 입력해 주세요.`);
  }
  const { data, error } = await client
    .from('profiles')
    .update({ nickname: next })
    .eq('id', userId)
    .select('id, nickname, avatar_url, created_at')
    .single();
  if (error) throw toAppError(error);
  return data;
};
