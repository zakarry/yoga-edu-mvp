/**
 * 先生の返事に出てきた実践を、そのまま始められるようにする。
 *
 * 2026-12-19: 実機の会話で、先生が「完全呼吸を数回繰り返します」「3回繰り返しましょう」
 * と、その場でテキストの即席メニューを作っていた。サイトには録音ガイド付きの
 * 完全なヨガ呼吸（3分）があるのに使われず、タイマーも記録も残らない。
 * 利用者の言葉だけを見てボタンを決めていたのが原因。先生の返事も見る。
 */
import { extractBreathworkId, extractMeditationId } from '../services/safetyAndIntent';
import { getBreathworkEntry } from './breathworkCatalog';
import { getMeditationEntry } from './meditationCatalog';
import type { DirectPracticeAction } from './directPracticePick';

export function pickPracticeFromTeacherReply(replyText: string): DirectPracticeAction | null {
  const breath = extractBreathworkId(replyText);
  if (breath) {
    const entry = getBreathworkEntry(breath);
    if (entry && entry.status === 'active') {
      return { type: 'start_breathwork', targetId: breath, label: `${entry.nameJa}を始める` };
    }
  }
  const meditation = extractMeditationId(replyText);
  if (meditation) {
    const entry = getMeditationEntry(meditation);
    if (entry) {
      return { type: 'start_meditation', targetId: meditation, label: `${entry.nameJa}を始める` };
    }
  }
  return null;
}
