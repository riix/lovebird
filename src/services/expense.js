import { requireSupabase, supabase } from '../lib/supabase.js';
import { getCategory } from '../constants/categories.js';
import { getGiftName, toGift } from '../utils/gifts.js';
import { toAppError } from '../utils/errors.js';

const timeFormat = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false });
const formatTime = (isoString) => (isoString ? timeFormat.format(new Date(isoString)) : '');

const formatExpenseRow = (row, currentUserId, profilesById = {}) => {
  const isMine = row.user_id === currentUserId;
  // 탈퇴한 사람이 남긴 기록은 기록한 사람이 비어 있어요(person 'gone', 누구의 몫에도 안 들어가요).
  const isGone = row.user_id == null;
  const profile = profilesById[row.user_id];
  const memo = (row.memo || '').trim();
  const categoryLabel = getCategory(row.category).label;
  const gift = toGift(row);
  return {
    id: row.id,
    householdId: row.household_id,
    userId: row.user_id,
    person: isGone ? 'gone' : isMine ? 'me' : 'partner',
    name: isGone ? '탈퇴한 사람' : profile?.nickname || (isMine ? '나' : '상대방'),
    memo,
    // 화면에 보이는 이름. 경조사는 '김민수 결혼 · 메모'
    merchant: [gift && getGiftName(gift), memo].filter(Boolean).join(' · ') || categoryLabel,
    gift,
    amount: row.amount,
    category: row.category,
    categoryLabel,
    date: row.expense_date,
    createdAt: row.created_at,
    recurringId: row.recurring_id || null,
    highlighted: Boolean(row.is_highlighted),
    time: formatTime(row.created_at),
  };
};

// 예전에 기념일에 연결한 값(anniversary_id)은 읽지도 고치지도 않아요. 그래서 기록을 수정해도 서버에 그대로 남아요(엑셀 내보내기만 읽어요).
const COLUMNS = 'id, household_id, user_id, amount, category, memo, expense_date, created_at, updated_at, recurring_id, is_highlighted, gift_kind, gift_person';

// 가계부의 지출을 최신순으로 받아요(이름 붙이기 전 원본 행). 앱을 열 때 가족 정보와 동시에 받으려고 나눠 두었어요.
// 서버는 한 번에 1,000줄까지만 돌려줘요. 가져오기로 기록이 많아져도 빠짐없이 받도록 1,000줄씩 이어 받아요.
const PAGE_SIZE = 1000;
export const fetchExpenseRows = async (householdId) => {
  const rows = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await requireSupabase()
      .from('expenses')
      .select(COLUMNS)
      .eq('household_id', householdId)
      .order('expense_date', { ascending: false })
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .range(from, from + PAGE_SIZE - 1);
    if (error) throw toAppError(error);
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
};

export const toExpenses = (rows, currentUserId, profilesById) => rows.map((row) => formatExpenseRow(row, currentUserId, profilesById));

export const listExpenses = async (householdId, currentUserId, profilesById) => (
  toExpenses(await fetchExpenseRows(householdId), currentUserId, profilesById)
);

// 경조사 칸(DESIGN.md 3.35). 비우면 null로 저장해요.
const toGiftColumns = (gift) => ({ gift_kind: gift?.kind || null, gift_person: gift?.person.trim() || null });

export const createExpense = async ({ householdId, userId, amount, category, memo, date, highlighted = false, gift = null }, profilesById) => {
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
      is_highlighted: highlighted,
      ...toGiftColumns(gift),
    })
    .select(COLUMNS)
    .single();

  if (error) throw toAppError(error);
  return formatExpenseRow(data, userId, profilesById);
};

export const updateExpense = async (id, { amount, category, memo, date, highlighted = false, gift = null }, currentUserId, profilesById) => {
  const client = requireSupabase();
  const { data, error } = await client
    .from('expenses')
    .update({
      amount,
      category,
      memo: (memo || '').trim(),
      expense_date: date,
      is_highlighted: highlighted,
      ...toGiftColumns(gift),
    })
    .eq('id', id)
    .select(COLUMNS)
    .single();

  if (error) throw toAppError(error);
  return formatExpenseRow(data, currentUserId, profilesById);
};

export const deleteExpense = async (id) => {
  const client = requireSupabase();
  const { error } = await client.from('expenses').delete().eq('id', id);
  if (error) throw toAppError(error);
};

// 파일에서 기록 가져오기(DESIGN.md 3.23). 먼저 서버에 가져오기를 시작하고(연속 가져오기 제한을 서버가 세요),
// 500건씩 나눠 보내요. 가계부와 기록한 사람은 서버가 '나'로 정해요.
// 묶음 하나가 인터넷 문제로 실패하면 한 번 더 보내 봐요(서버가 같은 묶음은 두 번 넣지 않아요). 그래도 실패하면 그때까지 넣은 건수를 붙여 알려요.
export const importExpenses = async (householdId, rows, { batchSize = 500, onProgress } = {}) => {
  const client = requireSupabase();
  const { data: importId, error: beginError } = await client.rpc('begin_expense_import', { p_household_id: householdId, p_count: rows.length });
  if (beginError) throw toAppError(beginError);
  let done = 0;
  for (let from = 0; from < rows.length; from += batchSize) {
    const batch = rows.slice(from, from + batchSize).map(({ date, amount, category, memo }) => ({ date, amount, category, memo }));
    let result = await client.rpc('import_expense_batch', { p_import_id: importId, p_offset: from, p_rows: batch });
    if (result.error && !/[가-힣]/.test(result.error.message || '')) {
      result = await client.rpc('import_expense_batch', { p_import_id: importId, p_offset: from, p_rows: batch });
    }
    if (result.error) {
      const error = toAppError(result.error);
      error.imported = done;
      throw error;
    }
    done += result.data || batch.length;
    onProgress?.(done);
  }
  return done;
};

// 고정 지출(매달 반복) 규칙. 켜진 것만 가져와요.
export const listRecurringRules = async (householdId) => {
  const client = requireSupabase();
  const { data, error } = await client
    .from('recurring_expenses')
    .select('id, user_id, amount, category, memo, day_of_month, last_month, active')
    .eq('household_id', householdId)
    .eq('active', true);
  if (error) throw toAppError(error);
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
  if (error) throw toAppError(error);
  return data || 0;
};

// 다음 달 '나갈 예정' 수정: 반복 규칙만 고쳐요(이미 기록된 지출은 그대로). 본인 반복만.
// 반복일이 이미 지났고 이번 달 기록이 없으면 서버가 바로 기록하고 그 건수를 돌려줘요.
export const updateRecurring = async (ruleId, { amount, category, memo, day }) => {
  const { data, error } = await requireSupabase().rpc('update_recurring_expense', {
    p_rule_id: ruleId, p_amount: amount, p_category: category, p_memo: (memo || '').trim(), p_day: day,
  });
  if (error) throw toAppError(error);
  return data || 0;
};

// 반복 끄기(부부 둘 다 가능). 이미 기록된 지출은 남아요.
export const stopRecurring = async (ruleId) => {
  const { error } = await requireSupabase().rpc('stop_recurring_expense', { p_rule_id: ruleId });
  if (error) throw toAppError(error);
};

// 앱을 열 때 밀린 반복을 따라잡아요. 기록한 건수를 돌려줘요.
export const runDueRecurring = async (householdId) => {
  const { data, error } = await requireSupabase().rpc('run_household_recurring_expenses', { p_household_id: householdId });
  if (error) throw toAppError(error);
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
