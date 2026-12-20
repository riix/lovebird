import { requireSupabase } from '../lib/supabase.js';
import { toAppError } from '../utils/errors.js';

// 가족 기념일(가계부별, 부부 둘 다 등록·수정·삭제). DESIGN.md 3.18
const COLUMNS = 'id, household_id, created_by, name, kind, month, day, is_lunar, expected_amount, created_at';

const toAnniversary = (row) => ({
  id: row.id,
  householdId: row.household_id,
  createdBy: row.created_by,
  name: row.name,
  kind: row.kind,
  month: row.month,
  day: row.day,
  isLunar: row.is_lunar,
  expectedAmount: row.expected_amount || null,
});

const toRow = ({ name, kind, month, day, isLunar, expectedAmount }) => ({
  name: name.trim(),
  kind,
  month,
  day,
  is_lunar: isLunar,
  expected_amount: expectedAmount || null,
});

export const listAnniversaries = async (householdId) => {
  const { data, error } = await requireSupabase()
    .from('anniversaries')
    .select(COLUMNS)
    .eq('household_id', householdId)
    .order('month')
    .order('day');
  if (error) throw toAppError(error);
  return (data || []).map(toAnniversary);
};

export const createAnniversary = async (householdId, values) => {
  const { data, error } = await requireSupabase()
    .from('anniversaries')
    .insert({ household_id: householdId, ...toRow(values) })
    .select(COLUMNS)
    .single();
  if (error) throw toAppError(error);
  return toAnniversary(data);
};

export const updateAnniversary = async (id, values) => {
  const { data, error } = await requireSupabase()
    .from('anniversaries')
    .update(toRow(values))
    .eq('id', id)
    .select(COLUMNS)
    .single();
  if (error) throw toAppError(error);
  return toAnniversary(data);
};

export const deleteAnniversary = async (id) => {
  const { error } = await requireSupabase().from('anniversaries').delete().eq('id', id);
  if (error) throw toAppError(error);
};
