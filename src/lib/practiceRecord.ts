// Records what was practiced, and the one-question answer about an asana, so the karte can show the
// activity and the home can use it for the next recommendation.
// - Practice: account (when logged in and 「練習の記録を保存する」 is on) or this phone only.
// - Answer: AI先生's memory (see below). Skipping a step or not answering records nothing and means nothing.
import type { PrivacySettings } from './auth';
import { savePracticeLog } from '../services/practiceLogService';
import { saveLocalPracticeLog } from './aiTeacherStorage';
import { getMemory, addMemory, removeMemory } from '../services/aiTeacherMemoryService';
import { getCatalogEntry, getCatalogEntryByName } from './poseCatalog';
import type { AsanaTaste, AsanaAnswer } from './todayPractice';

export type RecordedType = 'asana' | 'pranayama' | 'dhyana' | 'sequence';
type Who = { user: { id: string } | null; privacy: PrivacySettings | null };

/**
 * 記録して、クラウドに入ったときはその一行のIDを返す。
 * 2026-12-19: 実践後の一言を、保存したあとで書き足すため。
 * 端末だけに残したときとオフのときは null。
 */
export async function recordPractice(who: Who, item: { type: RecordedType; name: string; durationMin: number }): Promise<{ logId: string | null }> {
  const log = {
    practice_type: item.type,
    practice_name: item.name,
    duration_min: item.durationMin,
    mood_before: null,
    mood_after: null,
    note: null,
    ai_teacher_used: false,
    practice_session_id: crypto.randomUUID(),
  };
  try {
    if (who.user && who.privacy?.save_practice_history) {
      const { data, error, savedToCloud } = await savePracticeLog(who.user.id, who.privacy, log);
      if (!error && savedToCloud) return { logId: data?.id ?? null };
    }
    saveLocalPracticeLog(log);
  } catch {
    // Recording must never interrupt a practice.
  }
  return { logId: null };
}

// ── 「またやりたい／これは好みではない」 ──
// The answer lives in ONE place: AI先生's memory (favorite_practice / disliked_practice) — the same list the member
// sees and edits under 「先生が覚えていること」 and that the AI先生 conversation reads. The home's asana choice reads it
// from there too, so deleting or changing an entry changes the next choice.
//   not logged in            → this phone's memory
//   logged in, AI利用 on     → the account's memory
//   logged in, AI利用 off    → not kept and not used (the member turned it off)

const TASTE_TYPES = ['favorite_practice', 'disliked_practice'] as const;

function isActiveAsana(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  const e = getCatalogEntry(id);
  return !!e && e.type === 'asana' && e.status === 'active';
}

/** false when a logged-in member has turned 「AI先生に好みと診断を使わせる」 off. */
export function canRememberTaste(who: Who): boolean {
  return !who.user || !!who.privacy?.allow_ai_memory;
}

export async function loadAsanaTaste(who: Who): Promise<AsanaTaste> {
  if (!canRememberTaste(who)) return { liked: [], disliked: [] };
  try {
    const entries = (await getMemory(who.user?.id ?? null)).filter((e) => e.active); // newest first
    const ids = (type: string) => [...new Set(entries.filter((e) => e.type === type).map((e) => getCatalogEntryByName(e.label)?.id).filter(isActiveAsana))];
    return { liked: ids('favorite_practice'), disliked: ids('disliked_practice') };
  } catch {
    return { liked: [], disliked: [] };
  }
}

/** Saves the answer, replacing any earlier answer about the same asana (never both 好き and 好みではない). */
export async function saveAsanaAnswer(who: Who, poseId: string, answer: AsanaAnswer): Promise<{ saved: boolean; taste: AsanaTaste }> {
  const name = getCatalogEntry(poseId)?.nameJa;
  if (!name || !canRememberTaste(who)) return { saved: false, taste: await loadAsanaTaste(who) };
  const userId = who.user?.id ?? null;
  try {
    for (const e of await getMemory(userId)) {
      if ((TASTE_TYPES as readonly string[]).includes(e.type) && e.label === name) await removeMemory(userId, e.id);
    }
    const added = await addMemory(userId, { type: answer === 'again' ? 'favorite_practice' : 'disliked_practice', label: name, source: 'user_reported' });
    return { saved: !!added, taste: await loadAsanaTaste(who) };
  } catch {
    return { saved: false, taste: await loadAsanaTaste(who) };
  }
}

