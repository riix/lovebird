import { requireSupabase, supabase } from '../lib/supabase.js';

const translateAuthError = (error) => {
  const message = error?.message || '';
  if (message.includes('Invalid login credentials')) {
    return '이메일 또는 비밀번호가 올바르지 않습니다.';
  }
  if (message.includes('Email not confirmed')) {
    return '이메일 인증이 필요합니다. 메일함을 확인해 주세요.';
  }
  if (message.includes('User already registered')) {
    return '이미 가입된 이메일입니다. 로그인해 주세요.';
  }
  if (message.includes('Password should be at least')) {
    return '비밀번호는 6자 이상으로 입력해 주세요.';
  }
  if (message.includes('Unable to validate email address')) {
    return '올바른 이메일 주소를 입력해 주세요.';
  }
  return message || '인증 처리 중 문제가 발생했습니다.';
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

export const signInWithEmail = async ({ email, password }) => {
  const client = requireSupabase();
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) throw new Error(translateAuthError(error));
  return data;
};

export const NICKNAME_MAX_LENGTH = 8;

// 한글 한 글자도, 이모지 하나도 1자로 셉니다.
export const nicknameLength = (value) => Array.from(value.trim()).length;

export const signUpWithEmail = async ({ email, password, nickname }) => {
  const client = requireSupabase();
  const cleanNickname = nickname.trim();
  if (nicknameLength(cleanNickname) > NICKNAME_MAX_LENGTH) {
    throw new Error(`닉네임은 ${NICKNAME_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: window.location.origin,
      data: cleanNickname ? { nickname: cleanNickname } : undefined,
    },
  });
  if (error) throw new Error(translateAuthError(error));
  return data;
};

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

export const getProfile = async (userId) => {
  const client = requireSupabase();
  const { data, error } = await client
    .from('profiles')
    .select('id, nickname, avatar_url, created_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data;
};

export const updateProfileNickname = async (userId, nickname) => {
  const client = requireSupabase();
  const next = nickname.trim();
  if (!next || nicknameLength(next) > NICKNAME_MAX_LENGTH) {
    throw new Error(`닉네임은 1자 이상 ${NICKNAME_MAX_LENGTH}자 이하로 입력해 주세요.`);
  }
  const { data, error } = await client
    .from('profiles')
    .update({ nickname: next })
    .eq('id', userId)
    .select('id, nickname, avatar_url, created_at')
    .single();
  if (error) throw new Error(error.message);
  return data;
};
