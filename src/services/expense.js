import { requireSupabase, supabase } from '../lib/supabase.js';
import { getCategory } from '../constants/categories.js';

const formatTime = (isoString) => {
  if (!isoString) return '';
  return new Intl.DateTimeFormat('ko-KR', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(isoString));
};

export const formatExpenseRow = (row, currentUserId, profilesById = {}) => {
  const isMine = row.user_id === currentUserId;
  const profile = profilesById[row.user_id];
  const memo = (row.memo || '').trim();
  const categoryLabel = getCategory(row.category).label;
  return {
    id: row.id,
    householdId: row.household_id,
    userId: row.user_id,
    person: isMine ? 'me' : 'partner',
    name: profile?.nickname || (isMine ? '나' : '상대방'),
    memo,
    merchant: memo || categoryLabel,
    amount: row.amount,
    category: row.category,
    categoryLabel,
    date: row.expense_date,
    createdAt: row.created_at,
    time: formatTime(row.created_at),
  };
};

export const listExpenses = async (householdId, currentUserId, profilesById) => {
  const client = requireSupabase();
  const { data, error } = await client
    .from('expenses')
    .select('id, household_id, user_id, amount, category, memo, expense_date, created_at, updated_at')
    .eq('household_id', householdId)
    .order('expense_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data || []).map((row) => formatExpenseRow(row, currentUserId, profilesById));
};

export const createExpense = async ({ householdId, userId, amount, category, memo, date }, profilesById) => {
  const client = requireSupabase();
  const { data, error } = await client
    .from('expenses')
    .insert({
      household_id: householdId,
      user_id: userId,
      amount,
      category,
      memo: (memo || '').trim(),
      expense_date: date,
    })
    .select('id, household_id, user_id, amount, category, memo, expense_date, created_at, updated_at')
    .single();

  if (error) throw new Error(error.message);
  return formatExpenseRow(data, userId, profilesById);
};

export const updateExpense = async (id, { amount, category, memo, date }, currentUserId, profilesById) => {
  const client = requireSupabase();
  const { data, error } = await client
    .from('expenses')
    .update({
      amount,
      category,
      memo: (memo || '').trim(),
      expense_date: date,
    })
    .eq('id', id)
    .select('id, household_id, user_id, amount, category, memo, expense_date, created_at, updated_at')
    .single();

  if (error) throw new Error(error.message);
  return formatExpenseRow(data, currentUserId, profilesById);
};

export const deleteExpense = async (id) => {
  const client = requireSupabase();
  const { error } = await client.from('expenses').delete().eq('id', id);
  if (error) throw new Error(error.message);
};

export const subscribeToHouseholdChanges = (householdId, { onExpenseChange, onMemberChange, onHouseholdChange }) => {
  if (!supabase || !householdId) return () => {};

  const channel = supabase
    .channel(`household-${householdId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'expenses',
        filter: `household_id=eq.${householdId}`,
      },
      () => onExpenseChange?.(),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'household_members',
        filter: `household_id=eq.${householdId}`,
      },
      () => onMemberChange?.(),
    )
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'households',
        filter: `id=eq.${householdId}`,
      },
      (payload) => onHouseholdChange?.(payload.new),
    )
    .subscribe((status, err) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        console.warn(`[realtime] household channel ${status}`, err?.message || '');
      }
    });

  return () => {
    supabase.removeChannel(channel);
  };
};
