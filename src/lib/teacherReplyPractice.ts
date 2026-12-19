/**
 * 先生の返事に出てきた実践を、そのまま始められるようにする。
 *
 * 2026-12-19: 実機の会話で、先生が「完全呼吸を数回繰り返します」「3回繰り返しましょう」
 * と、その場でテキストの即席メニューを作っていた。サイトには録音ガイド付きの
 * 完全なヨガ呼吸（3分）があるのに使われず、タイマーも記録も残らない。
 * 利用者の言葉だけを見てボタンを決めていたのが原因。先生の返事も見る。
 *
 * 2026-12-19 追記: 公開後に試したら、先生は「座ったままできる簡単な呼吸から
 * 始めましょう」と、実践の名前を言わずに誘っていた。名前が無いと引けないので
 * ボタンが出ない。名前が無くても「呼吸」「瞑想」から既定の実践を出す。
 * 呼吸と瞑想の両方に触れていたら両方出す（利用者に選んでもらう）。
 */
import { extractBreathworkId, extractMeditationId } from '../services/safetyAndIntent';
import { getBreathworkEntry } from './breathworkCatalog';
import { getMeditationEntry } from './meditationCatalog';
import { formatPracticeDuration, type DirectPracticeAction } from './directPracticePick';

/** 名前が出てこないときの既定。どちらもサイトの基本に置いている実践。 */
const DEFAULT_BREATHWORK_ID = 'complete-yoga-breathing';
const DEFAULT_MEDITATION_ID = 'susokukan-5min';

const BREATHWORK_MENTION = /呼吸|深呼吸|息を吸|息を吐/;
const MEDITATION_MENTION = /瞑想|めいそう/;

function breathworkAction(id: string): DirectPracticeAction | null {
  const entry = getBreathworkEntry(id);
  if (!entry || entry.status !== 'active') return null;
  return {
    type: 'start_breathwork',
    targetId: id,
    label: `${entry.nameJa}を始める（${entry.defaultDurationMin}分）`,
  };
}

function meditationAction(id: string): DirectPracticeAction | null {
  const entry = getMeditationEntry(id);
  if (!entry) return null;
  return {
    type: 'start_meditation',
    targetId: id,
    label: `${entry.nameJa}を始める（${formatPracticeDuration(entry.durationSec)}）`,
  };
}

/**
 * 先生の返事から、始められる実践を拾う。多くても2つ（呼吸と瞑想を1つずつ）。
 * 誘っているかどうかの判定は呼び出し側で済ませている前提。
 */
export function pickPracticesFromTeacherReply(replyText: string): DirectPracticeAction[] {
  const out: DirectPracticeAction[] = [];

  const namedBreath = extractBreathworkId(replyText);
  const breath = namedBreath
    ? breathworkAction(namedBreath)
    : BREATHWORK_MENTION.test(replyText)
      ? breathworkAction(DEFAULT_BREATHWORK_ID)
      : null;
  if (breath) out.push(breath);

  const namedMeditation = extractMeditationId(replyText);
  const meditation = namedMeditation
    ? meditationAction(namedMeditation)
    : MEDITATION_MENTION.test(replyText)
      ? meditationAction(DEFAULT_MEDITATION_ID)
      : null;
  if (meditation) out.push(meditation);

  return out;
}

/** 以前の1つだけ返す形。既存の呼び出し元のために残す。 */
export function pickPracticeFromTeacherReply(replyText: string): DirectPracticeAction | null {
  return pickPracticesFromTeacherReply(replyText)[0] ?? null;
}
