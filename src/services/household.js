import { requireSupabase } from '../lib/supabase.js';
import { toAppError } from '../utils/errors.js';

// onHousehold(householdId): 가계부를 찾자마자 불러 줘요. 지출 같은 다른 데이터를 가족 정보와 동시에 받기 시작할 수 있어요.
export const getMyHouseholdContext = async (userId, { onHousehold } = {}) => {
  const client = requireSupabase();

  const { data: membership, error: memberError } = await client
    .from('household_members')
    .select('household_id, joined_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (memberError) throw new Error(memberError.message);

  if (!membership) {
    const { data: myProfile, error: profileError } = await client
      .from('profiles')
      .select('id, nickname, avatar_url, created_at')
      .eq('id', userId)
      .maybeSingle();
    if (profileError) throw new Error(profileError.message);
    return { household: null, members: [], profilesById: myProfile ? { [myProfile.id]: myProfile } : {}, me: myProfile, partner: null };
  }

  onHousehold?.(membership.household_id);

  const [{ data: household, error: householdError }, { data: members, error: membersError }] = await Promise.all([
    client
      .from('households')
      .select('id, name, created_by, created_at')
      .eq('id', membership.household_id)
      .single(),
    client
      .from('household_members')
      .select('id, household_id, user_id, joined_at')
      .eq('household_id', membership.household_id)
      .order('joined_at', { ascending: true }),
  ]);

  if (householdError) throw new Error(householdError.message);
  if (membersError) throw new Error(membersError.message);

  const userIds = members.map((item) => item.user_id);
  const { data: profiles, error: profilesError } = await client
    .from('profiles')
    .select('id, nickname, avatar_url, created_at')
    .in('id', userIds);

  if (profilesError) throw new Error(profilesError.message);

  const profilesById = Object.fromEntries((profiles || []).map((profile) => [profile.id, profile]));
  const enrichedMembers = members.map((member) => ({
    ...member,
    profile: profilesById[member.user_id] || { id: member.user_id, nickname: '사용자', avatar_url: null },
  }));

  const me = profilesById[userId] || null;
  const partnerMember = enrichedMembers.find((member) => member.user_id !== userId) || null;
  const partner = partnerMember ? partnerMember.profile : null;

  return {
    household,
    members: enrichedMembers,
    profilesById,
    me,
    partner,
    myJoinedAt: membership.joined_at,
  };
};

export const HOUSEHOLD_NAME_MAX_LENGTH = 10;

// 한글 한 글자도, 이모지 하나도 1자로 셉니다.
const householdNameLength = (value) => Array.from(value.trim()).length;

export const createHousehold = async (name) => {
  const client = requireSupabase();
  if (name && householdNameLength(name) > HOUSEHOLD_NAME_MAX_LENGTH) {
    throw new Error(`가계부 이름은 ${HOUSEHOLD_NAME_MAX_LENGTH}자까지 쓸 수 있어요.`);
  }
  const { data, error } = await client.rpc('create_household', {
    p_name: name?.trim() || '우리의 가계부',
  });
  if (error) throw toAppError(error);
  return data;
};

export const createHouseholdInvite = async () => {
  const client = requireSupabase();
  const { data, error } = await client.rpc('create_household_invite');
  if (error) throw toAppError(error);
  return data;
};

export const acceptHouseholdInvite = async (code) => {
  const client = requireSupabase();
  const { data, error } = await client.rpc('accept_household_invite', {
    p_code: code.trim(),
  });
  if (error) throw toAppError(error);
  return data;
};

export const renameHousehold = async (name) => {
  const client = requireSupabase();
  const next = name.trim();
  if (!next || householdNameLength(next) > HOUSEHOLD_NAME_MAX_LENGTH) {
    throw new Error(`가계부 이름은 1~${HOUSEHOLD_NAME_MAX_LENGTH}자로 입력해 주세요.`);
  }
  const { data, error } = await client.rpc('rename_household', { p_name: next });
  if (error) throw toAppError(error);
  return { id: data.id, name: data.name, created_by: data.created_by, created_at: data.created_at };
};

// 상대방이 탈퇴했다는 알림 중 아직 안 본 것(내가 들어온 뒤의 것만). 실패해도 화면은 열어요.
export const listUnseenDepartures = async (householdId, sinceIso) => {
  let query = requireSupabase()
    .from('household_departures')
    .select('id, nickname, kept_records, left_at')
    .eq('household_id', householdId)
    .is('seen_at', null)
    .order('left_at', { ascending: false });
  if (sinceIso) query = query.gt('left_at', sinceIso);
  const { data, error } = await query;
  if (error) throw toAppError(error);
  return data || [];
};

export const markDeparturesSeen = async (ids) => {
  if (!ids.length) return;
  const { error } = await requireSupabase()
    .from('household_departures')
    .update({ seen_at: new Date().toISOString() })
    .in('id', ids);
  if (error) throw toAppError(error);
};
