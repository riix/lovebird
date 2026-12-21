import { requireSupabase, supabase } from '../lib/supabase.js';
import { toAppError } from '../utils/errors.js';

// 한 달 지출 예산(DESIGN.md 3.25). 12/21 수입 기록은 DB와 함께 지웠어요(수입은 나중에 따로).
// 예산: 달마다 이어지는 줄들(오래된 순). month는 'YYYY-MM'.
export const listBudgets = async (householdId) => {
  const { data, error } = await requireSupabase()
    .from('budgets')
    .select('effective_month, amount, member_amounts, updated_by, updated_at')
    .eq('household_id', householdId)
    .order('effective_month', { ascending: true });
  if (error) throw toAppError(error);
  return (data || []).map((row) => ({
    month: row.effective_month.slice(0, 7),
    amount: row.amount,
    // 사람별 칸(12/21 사용자 '두 사람 각자의 예산 입력필드 나눠줘', 합 = amount). 예전 줄은 null.
    memberAmounts: row.member_amounts || null,
    updatedBy: row.updated_by,
    updatedAt: row.updated_at,
  }));
};

// 사람별 금액 { userId: 금액 }으로 정해요. 합이 그 달 지출 예산, 빈 객체면 그 달부터 예산 없음.
// 내 칸만 정하기(null이면 내 칸 비움). 상대 칸은 DB가 그대로 둬요(12/21 사용자 '기록은 내것만').
export const setMyBudget = async (householdId, month, amount) => {
  const { error } = await requireSupabase().rpc('set_my_budget', { p_household_id: householdId, p_month: `${month}-01`, p_amount: amount });
  if (error) throw toAppError(error);
};

export const subscribeToBudgetChanges = (householdId, onBudgetChange) => {
  if (!supabase || !householdId) return () => {};
  const channel = supabase
    .channel(`household-budget-${householdId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'budgets', filter: `household_id=eq.${householdId}` }, () => onBudgetChange())
    .subscribe((status, err) => {
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') console.warn(`[realtime] budget channel ${status}`, err?.message || '');
    });
  return () => { supabase.removeChannel(channel); };
};
