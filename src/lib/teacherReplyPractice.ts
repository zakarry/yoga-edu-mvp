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
 *
 * 2026-12-19 追記 2: 先生が「木のポーズ（ヴルクシャーサナ）」を勧めているのに、
 * ボタンは「完全なヨガ呼吸」だった。「呼吸をゆっくり続けながら」の一語を拾って
 * 既定を出し、アーサナは見ていなかった。アーサナの名前も拾い、
 * 名前が一つでも出ていたら既定は使わない。
 */
import { extractBreathworkId, extractMeditationId, extractPoseId } from '../services/safetyAndIntent';
import { getPoseById } from './poseLibrary';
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

function poseAction(id: string): DirectPracticeAction | null {
  const pose = getPoseById(id);
  if (!pose || pose.type !== 'asana') return null;
  return { type: 'start_pose', targetId: id, label: `${pose.name}を始める` };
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
  const namedPose = extractPoseId(replyText);
  const namedBreath = extractBreathworkId(replyText);
  const namedMeditation = extractMeditationId(replyText);
  // 名前が一つでも出ていたら、それだけを出す。既定は混ぜない。
  // 混ぜると、木のポーズの話に完全なヨガ呼吸のボタンが並ぶ。
  const named = !!(namedPose || namedBreath || namedMeditation);

  const out: DirectPracticeAction[] = [];

  // HYPの順で並べる：アーサナ → 呼吸 → 瞑想。
  const pose = namedPose ? poseAction(namedPose) : null;
  if (pose) out.push(pose);

  const breath = namedBreath
    ? breathworkAction(namedBreath)
    : !named && BREATHWORK_MENTION.test(replyText)
      ? breathworkAction(DEFAULT_BREATHWORK_ID)
      : null;
  if (breath) out.push(breath);

  const meditation = namedMeditation
    ? meditationAction(namedMeditation)
    : !named && MEDITATION_MENTION.test(replyText)
      ? meditationAction(DEFAULT_MEDITATION_ID)
      : null;
  if (meditation) out.push(meditation);

  // 並べすぎない。選べるのは2つまで。
  return out.slice(0, 2);
}

/** 以前の1つだけ返す形。既存の呼び出し元のために残す。 */
export function pickPracticeFromTeacherReply(replyText: string): DirectPracticeAction | null {
  return pickPracticesFromTeacherReply(replyText)[0] ?? null;
}
