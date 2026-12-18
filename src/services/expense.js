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

const formatExpenseRow = (row, currentUserId, profilesById = {}) => {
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
    recurringId: row.recurring_id || null,
    anniversaryId: row.anniversary_id || null,
    time: formatTime(row.created_at),
  };
};

const BASE_COLUMNS = 'id, household_id, user_id, amount, category, memo, expense_date, created_at, updated_at, recurring_id';
// 기념일 연결(anniversary_id)은 마이그레이션 20261218124000 뒤에 생겨요. 아직 없으면 연결 없이 동작해요.
let hasAnniversaryColumn = true;
const columns = () => (hasAnniversaryColumn ? `${BASE_COLUMNS}, anniversary_id` : BASE_COLUMNS);
const isMissingColumn = (error) => error?.code === '42703' || /anniversary_id/.test(error?.message || '');

export const listExpenses = async (householdId, currentUserId, profilesById) => {
  const client = requireSupabase();
  const query = () => client
    .from('expenses')
    .select(columns())
    .eq('household_id', householdId)
    .order('expense_date', { ascending: false })
    .order('created_at', { ascending: false });
  let { data, error } = await query();
  if (error && hasAnniversaryColumn && isMissingColumn(error)) {
    hasAnniversaryColumn = false;
    ({ data, error } = await query());
  }

  if (error) throw new Error(error.message);
  return (data || []).map((row) => formatExpenseRow(row, currentUserId, profilesById));
};

// anniversaryId: undefined면 건드리지 않고, null이면 연결을 풀어요.
const withAnniversary = (values, anniversaryId) => (
  hasAnniversaryColumn && anniversaryId !== undefined ? { ...values, anniversary_id: anniversaryId } : values
);

export const createExpense = async ({ householdId, userId, amount, category, memo, date, anniversaryId }, profilesById) => {
  const client = requireSupabase();
  const { data, error } = await client
    .from('expenses')
    .insert(withAnniversary({
      household_id: householdId,
      user_id: userId,
      amount,
      category,
      memo: (memo || '').trim(),
      expense_date: date,
    }, anniversaryId || undefined))
    .select(columns())
    .single();

  if (error) throw new Error(error.message);
  return formatExpenseRow(data, userId, profilesById);
};

export const updateExpense = async (id, { amount, category, memo, date, anniversaryId }, currentUserId, profilesById) => {
  const client = requireSupabase();
  const { data, error } = await client
    .from('expenses')
    .update(withAnniversary({
      amount,
      category,
      memo: (memo || '').trim(),
      expense_date: date,
    }, anniversaryId))
    .eq('id', id)
    .select(columns())
    .single();

  if (error) throw new Error(error.message);
  return formatExpenseRow(data, currentUserId, profilesById);
};

export const deleteExpense = async (id) => {
  const client = requireSupabase();
  const { error } = await client.from('expenses').delete().eq('id', id);
  if (error) throw new Error(error.message);
};

// 고정 지출(매달 반복) 규칙. 켜진 것만 가져와요.
export const listRecurringRules = async (householdId) => {
  const client = requireSupabase();
  const { data, error } = await client
    .from('recurring_expenses')
    .select('id, user_id, amount, category, memo, day_of_month, last_month, active')
    .eq('household_id', householdId)
    .eq('active', true);
  if (error) throw new Error(error.message);
  return (data || []).map((row) => ({
    id: row.id,
    userId: row.user_id,
    day: row.day_of_month,
    amount: row.amount,
    category: row.category,
    memo: (row.memo || '').trim(),
    lastMonth: (row.last_month || '').slice(0, 7),
  }));
};

// 내 지출을 매달 반복으로 켜요. 지난 반복일이 이미 지났으면 서버가 바로 기록하고 그 건수를 돌려줘요.
export const startRecurring = async (expenseId) => {
  const { data, error } = await requireSupabase().rpc('start_recurring_expense', { p_expense_id: expenseId });
  if (error) throw new Error(error.message);
  return data || 0;
};

// 다음 달 '나갈 예정' 수정: 반복 규칙만 고쳐요(이미 기록된 지출은 그대로). 본인 반복만.
// 반복일이 이미 지났고 이번 달 기록이 없으면 서버가 바로 기록하고 그 건수를 돌려줘요.
export const updateRecurring = async (ruleId, { amount, category, memo, day }) => {
  const { data, error } = await requireSupabase().rpc('update_recurring_expense', {
    p_rule_id: ruleId, p_amount: amount, p_category: category, p_memo: (memo || '').trim(), p_day: day,
  });
  if (error) throw new Error(error.message);
  return data || 0;
};

// 반복 끄기(부부 둘 다 가능). 이미 기록된 지출은 남아요.
export const stopRecurring = async (ruleId) => {
  const { error } = await requireSupabase().rpc('stop_recurring_expense', { p_rule_id: ruleId });
  if (error) throw new Error(error.message);
};

// 앱을 열 때 밀린 반복을 따라잡아요. 기록한 건수를 돌려줘요.
export const runDueRecurring = async (householdId) => {
  const { data, error } = await requireSupabase().rpc('run_household_recurring_expenses', { p_household_id: householdId });
  if (error) throw new Error(error.message);
  return data || 0;
};

export const subscribeToHouseholdChanges = (householdId, { onExpenseChange, onMemberChange, onHouseholdChange, onRecurringChange, onAnniversaryChange }) => {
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
        event: '*',
        schema: 'public',
        table: 'recurring_expenses',
        filter: `household_id=eq.${householdId}`,
      },
      () => onRecurringChange?.(),
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'anniversaries',
        filter: `household_id=eq.${householdId}`,
      },
      () => onAnniversaryChange?.(),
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
