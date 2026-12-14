import { requireSupabase } from '../lib/supabase.js';

export const getMyHouseholdContext = async (userId) => {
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
  };
};

export const createHousehold = async (name) => {
  const client = requireSupabase();
  const { data, error } = await client.rpc('create_household', {
    p_name: name?.trim() || '우리의 가계부',
  });
  if (error) throw new Error(error.message);
  return data;
};

export const createHouseholdInvite = async () => {
  const client = requireSupabase();
  const { data, error } = await client.rpc('create_household_invite');
  if (error) throw new Error(error.message);
  return data;
};

export const acceptHouseholdInvite = async (code) => {
  const client = requireSupabase();
  const { data, error } = await client.rpc('accept_household_invite', {
    p_code: code.trim(),
  });
  if (error) throw new Error(error.message);
  return data;
};
