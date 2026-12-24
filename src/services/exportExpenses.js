import { requireSupabase } from '../lib/supabase.js';
import { toAppError } from '../utils/errors.js';

export const EXPORT_PAGE_SIZE = 1000;
const COLUMNS = 'id, user_id, amount, category, memo, expense_date, created_at, recurring_id, anniversary_id, subcategory, gift_person';

// 내보내기용: 가계부 기록을 오래된 순으로 1,000건씩 나눠 받아요(DESIGN.md 3.22).
// since('YYYY-MM-DD')가 있으면 그날부터. RLS 덕분에 내 가계부 기록만 내려와요.
// onProgress(지금까지 받은 건수)로 진행을 알려요.
export const fetchExpensesForExport = async (householdId, { since, onProgress } = {}) => {
  const client = requireSupabase();
  const rows = [];
  for (let from = 0; ; from += EXPORT_PAGE_SIZE) {
    let query = client
      .from('expenses')
      .select(COLUMNS)
      .eq('household_id', householdId);
    if (since) query = query.gte('expense_date', since);
    const { data, error } = await query
      .order('expense_date', { ascending: true })
      .order('created_at', { ascending: true })
      .order('id', { ascending: true })
      .range(from, from + EXPORT_PAGE_SIZE - 1);
    if (error) throw toAppError(error);
    rows.push(...(data || []));
    onProgress?.(rows.length);
    if (!data || data.length < EXPORT_PAGE_SIZE) return rows;
  }
};
