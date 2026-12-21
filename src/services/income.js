import { requireSupabase, supabase } from '../lib/supabase.js';
import { toAppError } from '../utils/errors.js';

// 수입 기록(주수입·추가수입)과 한 달 예산(DESIGN.md 3.25). 지출과 같이 기록한 본인만 고치고 지워요.
export const INCOME_KINDS = [
  { value: 'main', label: '주수입' },
  { value: 'extra', label: '추가수입' },
];
export const incomeKindLabel = (kind) => (kind === 'extra' ? '추가수입' : '주수입');

const COLUMNS = 'id, household_id, user_id, kind, amount, memo, income_date, created_at';

const formatIncomeRow = (row, currentUserId, profilesById = {}) => {
  const isMine = row.user_id === currentUserId;
  const isGone = row.user_id == null;
  const memo = (row.memo || '').trim();
  return {
    id: row.id,
    userId: row.user_id,
    person: isGone ? 'gone' : isMine ? 'me' : 'partner',
    name: isGone ? '탈퇴한 사람' : profilesById[row.user_id]?.nickname || (isMine ? '나' : '상대방'),
    kind: row.kind,
    kindLabel: incomeKindLabel(row.kind),
    memo,
    title: memo || incomeKindLabel(row.kind),
    amount: row.amount,
    date: row.income_date,
    createdAt: row.created_at,
  };
};

export const toIncomes = (rows, currentUserId, profilesById) => rows.map((row) => formatIncomeRow(row, currentUserId, profilesById));

// 수입은 한 달에 몇 건이라 한 번에 받아요(최신순).
export const fetchIncomeRows = async (householdId) => {
  const { data, error } = await requireSupabase()
    .from('incomes')
    .select(COLUMNS)
    .eq('household_id', householdId)
    .order('income_date', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(5000);
  if (error) throw toAppError(error);
  return data || [];
};

export const createIncome = async ({ householdId, userId, kind, amount, memo, date }, profilesById) => {
  const { data, error } = await requireSupabase()
    .from('incomes')
    .insert({ household_id: householdId, user_id: userId, kind, amount, memo: (memo || '').trim(), income_date: date })
    .select(COLUMNS)
    .single();
  if (error) throw toAppError(error);
  return formatIncomeRow(data, userId, profilesById);
};

export const updateIncome = async (id, { kind, amount, memo, date }, currentUserId, profilesById) => {
  const { data, error } = await requireSupabase()
    .from('incomes')
    .update({ kind, amount, memo: (memo || '').trim(), income_date: date })
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error) throw toAppError(error);
  return formatIncomeRow(data, currentUserId, profilesById);
};

export const deleteIncome = async (id) => {
  const { error } = await requireSupabase().from('incomes').delete().eq('id', id);
  if (error) throw toAppError(error);
};

// 예산: 달마다 이어지는 줄들(오래된 순). month는 'YYYY-MM'.
export const listBudgets = async (householdId) => {
  const { data, error } = await requireSupabase()
    .from('budgets')
    .select('effective_month, amount, updated_by, updated_at')
    .eq('household_id', householdId)
    .order('effective_month', { ascending: true });
  if (error) throw toAppError(error);
  return (data || []).map((row) => ({
    month: row.effective_month.slice(0, 7),
    amount: row.amount,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  }));
};

// amount가 null이면 그 달부터 예산 없음.
export const setBudget = async (householdId, month, amount) => {
  const { error } = await requireSupabase().rpc('set_budget', { p_household_id: householdId, p_month: `${month}-01`, p_amount: amount });
  if (error) throw toAppError(error);
};

export const subscribeToIncomeChanges = (householdId, { onIncomeChange, onBudgetChange }) => {
  if (!supabase || !householdId) return () => {};
  const channel = supabase
    .channel(`household-report-${householdId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'incomes', filter: `household_id=eq.${householdId}` }, () => onIncomeChange?.())
    .on('postgres_changes', { event: '*', schema: 'public', table: 'budgets', filter: `household_id=eq.${householdId}` }, () => onBudgetChange?.())
    .subscribe((status, err) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') console.warn(`[realtime] report channel ${status}`, err?.message || '');
    });
  return () => { supabase.removeChannel(channel); };
};
