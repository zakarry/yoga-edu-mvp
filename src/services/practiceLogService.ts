import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { PrivacySettings } from '../lib/auth';
import type { SafetyState, SafetyUrgency, SafetyCategory } from './diagnosisService';

export interface PracticeLog {
  id: string;
  user_id: string;
  practice_type: 'asana' | 'pranayama' | 'dhyana' | 'sequence' | 'program';
  practice_name: string;
  duration_min: number | null;
  mood_before: string | null;
  mood_after: string | null;
  note: string | null;
  ai_teacher_used: boolean;
  safety_state: SafetyState;
  safety_urgency: SafetyUrgency;
  requires_human_review: boolean;
  safety_category: SafetyCategory | null;
  created_at: string;
  practice_session_id: string;
  /** 実践後の一言。答えなければ null。 */
  fit: PracticeFit | null;
}

/** 実践が合っていたか。体調や気分ではなく、その実践の合い方だけを持つ。 */
export type PracticeFit = 'just_right' | 'too_hard' | 'too_easy';

export interface SavePracticeLogParams {
  practice_type: 'asana' | 'pranayama' | 'dhyana' | 'sequence' | 'program';
  practice_name: string;
  duration_min?: number | null;
  mood_before?: string | null;
  mood_after?: string | null;
  note?: string | null;
  ai_teacher_used?: boolean;
  safety_state?: SafetyState;
  safety_urgency?: SafetyUrgency;
  requires_human_review?: boolean;
  safety_category?: SafetyCategory | null;
  practice_session_id?: string;
  fit?: PracticeFit | null;
}

export interface PracticeSummary {
  asana: { count: number; totalMinutes: number; latestDate: string | null };
  pranayama: { count: number; totalMinutes: number; latestDate: string | null };
  dhyana: { count: number; totalMinutes: number; latestDate: string | null };
  sequence: { count: number; totalMinutes: number; latestDate: string | null };
}

export async function savePracticeLog(
  userId: string,
  privacy: PrivacySettings | null,
  params: SavePracticeLogParams,
): Promise<{ data: PracticeLog | null; error: string | null; savedToCloud: boolean }> {
  if (!supabase || !isSupabaseConfigured) {
    return { data: null, error: '現在クラウド保存を利用できません', savedToCloud: false };
  }

  if (!privacy?.save_practice_history) {
    return { data: null, error: null, savedToCloud: false };
  }

  const allowSensitive = privacy.allow_sensitive_data_storage;
  const noteToSave = allowSensitive ? (params.note ?? null) : null;
  const moodBeforeToSave = allowSensitive ? (params.mood_before ?? null) : null;
  const moodAfterToSave = allowSensitive ? (params.mood_after ?? null) : null;

  const insertPayload: Record<string, unknown> = {
    user_id: userId,
    practice_type: params.practice_type,
    practice_name: params.practice_name,
    duration_min: params.duration_min ?? null,
    mood_before: moodBeforeToSave,
    mood_after: moodAfterToSave,
    note: noteToSave,
    ai_teacher_used: params.ai_teacher_used ?? false,
    safety_state: params.safety_state ?? 'normal',
    safety_urgency: params.safety_urgency ?? 'none',
    requires_human_review: params.requires_human_review ?? false,
    safety_category: params.safety_category ?? null,
    practice_session_id: params.practice_session_id ?? crypto.randomUUID(),
    // 実践が合っていたかどうか。気分や体調ではないので、
    // allow_sensitive_data_storage の対象にはしない。
    fit: params.fit ?? null,
  };

  const { data, error } = await supabase
    .from('practice_logs')
    .insert(insertPayload)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      const { data: existing } = await supabase
        .from('practice_logs')
        .select('*')
        .eq('user_id', userId)
        .eq('practice_session_id', insertPayload.practice_session_id)
        .single();
      return { data: (existing as PracticeLog) ?? null, error: null, savedToCloud: true };
    }
    return { data: null, error: error.message, savedToCloud: false };
  }
  return { data: data as PracticeLog, error: null, savedToCloud: true };
}

/**
 * 2026-12-19: 実践後の一言を、あとから一行だけ書き足す。
 * practice_logs に UPDATE のポリシーは置いていない（置くと実践名も時間も
 * メモも書き換えられる）。fit だけを書く関数を呼ぶ。
 */
export async function setPracticeLogFit(logId: string, fit: PracticeFit | null): Promise<{ error: string | null }> {
  if (!supabase || !isSupabaseConfigured) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase.rpc('set_practice_log_fit', { p_log_id: logId, p_fit: fit });
  return { error: error ? error.message : null };
}

export async function getPracticeLogs(userId: string): Promise<{ data: PracticeLog[] | null; error: string | null }> {
  if (!supabase) return { data: null, error: '現在クラウド保存を利用できません' };
  const { data, error } = await supabase
    .from('practice_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) return { data: null, error: error.message };
  return { data: data as PracticeLog[], error: null };
}

export async function getPracticeSummary(userId: string): Promise<{ data: PracticeSummary | null; error: string | null }> {
  const { data, error } = await getPracticeLogs(userId);
  if (error) return { data: null, error };
  if (!data) return { data: null, error: null };

  const empty = { count: 0, totalMinutes: 0, latestDate: null };
  const summary: PracticeSummary = {
    asana: { ...empty },
    pranayama: { ...empty },
    dhyana: { ...empty },
    sequence: { ...empty },
  };

  for (const log of data) {
    const bucket = summary[log.practice_type as keyof PracticeSummary] ?? summary.asana;
    bucket.count++;
    if (log.duration_min) bucket.totalMinutes += log.duration_min;
    if (!bucket.latestDate || log.created_at > bucket.latestDate) {
      bucket.latestDate = log.created_at;
    }
  }

  return { data: summary, error: null };
}

export async function syncPendingLog(
  userId: string,
  privacy: PrivacySettings | null,
  log: { practice_type: string; practice_name: string; duration_min: number | null; mood_before: string | null; mood_after: string | null; note: string | null; ai_teacher_used: boolean; practice_session_id?: string },
): Promise<{ data: PracticeLog | null; error: string | null; savedToCloud: boolean }> {
  return savePracticeLog(userId, privacy, {
    practice_type: log.practice_type as SavePracticeLogParams['practice_type'],
    practice_name: log.practice_name,
    duration_min: log.duration_min,
    mood_before: log.mood_before,
    mood_after: log.mood_after,
    note: log.note,
    ai_teacher_used: log.ai_teacher_used,
    practice_session_id: log.practice_session_id,
  });
}

export async function deletePracticeLog(userId: string, logId: string): Promise<{ error: string | null }> {
  if (!supabase) return { error: '現在クラウド保存を利用できません' };
  const { error } = await supabase
    .from('practice_logs')
    .delete()
    .eq('id', logId)
    .eq('user_id', userId);
  return { error: error?.message ?? null };
}
