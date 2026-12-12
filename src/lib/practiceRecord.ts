// Records what was practiced, and the one-question answer about an asana, so the karte can show the
// activity and the home can use it for the next recommendation.
// - Practice: account (when logged in and 「練習の記録を保存する」 is on) or this phone only.
// - Answer: this phone, and AI先生's memory (favorite_practice / disliked_practice) when logged in and
//   「AI先生に使わせる」 is on. Skipping a step or not answering records nothing and means nothing.
import type { PrivacySettings } from './auth';
import { savePracticeLog } from '../services/practiceLogService';
import { saveLocalPracticeLog } from './aiTeacherStorage';
import { getMemory, addMemory, removeMemory } from '../services/aiTeacherMemoryService';
import { getCatalogEntry, getCatalogEntryByName } from './poseCatalog';
import { applyAsanaAnswer, type AsanaTaste, type AsanaAnswer } from './todayPractice';

export type RecordedType = 'asana' | 'pranayama' | 'dhyana';
type Who = { user: { id: string } | null; privacy: PrivacySettings | null };

export async function recordPractice(who: Who, item: { type: RecordedType; name: string; durationMin: number }): Promise<void> {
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
      const { error, savedToCloud } = await savePracticeLog(who.user.id, who.privacy, log);
      if (!error && savedToCloud) return;
    }
    saveLocalPracticeLog(log);
  } catch {
    // Recording must never interrupt a practice.
  }
}

// ── 「またやりたい／別のものがいい」 ──

const TASTE_KEY = 'yogai-asana-taste-v1';

export function loadAsanaTaste(): AsanaTaste {
  try {
    const t = JSON.parse(localStorage.getItem(TASTE_KEY) ?? 'null');
    if (t && Array.isArray(t.liked) && Array.isArray(t.disliked)) return { liked: t.liked.filter(isActiveAsana), disliked: t.disliked.filter(isActiveAsana) };
  } catch { /* fall through */ }
  return { liked: [], disliked: [] };
}

function isActiveAsana(id: unknown): id is string {
  if (typeof id !== 'string') return false;
  const e = getCatalogEntry(id);
  return !!e && e.type === 'asana' && e.status === 'active';
}

function storeTaste(taste: AsanaTaste) {
  try { localStorage.setItem(TASTE_KEY, JSON.stringify(taste)); } catch { /* ignore */ }
}

export async function saveAsanaAnswer(who: Who, poseId: string, answer: AsanaAnswer): Promise<AsanaTaste> {
  const taste = applyAsanaAnswer(loadAsanaTaste(), poseId, answer);
  storeTaste(taste);
  const name = getCatalogEntry(poseId)?.nameJa;
  if (name && who.user && who.privacy?.allow_ai_memory) {
    try {
      const entries = await getMemory(who.user.id);
      for (const e of entries) {
        if ((e.type === 'favorite_practice' || e.type === 'disliked_practice') && e.label === name) await removeMemory(who.user.id, e.id);
      }
      await addMemory(who.user.id, { type: answer === 'again' ? 'favorite_practice' : 'disliked_practice', label: name, source: 'user_reported' });
    } catch { /* this phone still has the answer */ }
  }
  return taste;
}

/** On another phone: bring the answers kept in AI先生's memory into this phone's list. */
export async function syncAsanaTasteFromMemory(who: Who): Promise<AsanaTaste> {
  const local = loadAsanaTaste();
  if (!who.user || !who.privacy?.allow_ai_memory) return local;
  try {
    const entries = (await getMemory(who.user.id)).filter((e) => e.active);
    const ids = (type: string) => entries.filter((e) => e.type === type).map((e) => getCatalogEntryByName(e.label)?.id).filter(isActiveAsana);
    const disliked = [...new Set([...local.disliked, ...ids('disliked_practice')])];
    const liked = [...new Set([...local.liked, ...ids('favorite_practice')])].filter((id) => !disliked.includes(id) || local.liked.includes(id));
    const merged = { liked, disliked: disliked.filter((id) => !local.liked.includes(id)) };
    storeTaste(merged);
    return merged;
  } catch {
    return local;
  }
}
