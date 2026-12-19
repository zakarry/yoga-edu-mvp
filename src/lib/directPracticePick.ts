import { getActiveMeditations } from './meditationCatalog';
import { getActiveBreathwork } from './breathworkCatalog';

export interface DirectPracticeAction {
  // 2026-12-19: 先生がアーサナを勧めたときも、そのポーズを始められるようにした。
  type: 'start_meditation' | 'start_breathwork' | 'start_pose';
  targetId: string;
  label: string;
}

/**
 * 2026-12-17: 「瞑想だけ5分」でボタンは出るのに、押すと空の「今日のプログラム」
 * 画面に移るだけで何も始まらなかった。ラベルだけが「5分の瞑想を始める」で、
 * 中身は画面を開く指示（open_today_plan）だったため。
 * 始められる実践が一つに決まるときは、その実践へ直接入る。
 */
export function formatPracticeDuration(sec: number): string {
  return sec % 60 === 0 ? `${sec / 60}分` : `${Math.floor(sec / 60)}分${sec % 60}秒`;
}

// 同じ長さが並んだときの優先順。完全呼吸を先に置き、クンバカとBox Breathingも
// 早い位置に入れる（この二つを外した呼吸の組み立てはしない）。
const DIRECT_BREATHWORK_PREFERENCE = [
  'complete-yoga-breathing',
  'abdominal-breathing',
  'box-breathing',
  'kumbhaka-intro',
  'anuloma-viloma',
  'brahmari',
  'thoracic-breathing',
];

export function pickDirectPractice(
  type: string | undefined,
  minutes: number | undefined,
): { action: DirectPracticeAction; note?: string } | null {
  const wantMin = minutes ?? 5;

  if (type === 'dhyana') {
    const list = getActiveMeditations();
    if (list.length === 0) return null;
    // 同じ長さなら数息観から。呼吸を数えるところから入るのが瞑想の入口になる。
    const best = [...list].sort((a, b) => {
      const d = Math.abs(a.durationSec / 60 - wantMin) - Math.abs(b.durationSec / 60 - wantMin);
      if (d !== 0) return d;
      if (a.id === 'susokukan-5min') return -1;
      if (b.id === 'susokukan-5min') return 1;
      return 0;
    })[0];
    const actual = formatPracticeDuration(best.durationSec);
    return {
      action: { type: 'start_meditation', targetId: best.id, label: `${best.nameJa}を始める` },
      note: `${best.nameJa}（${actual}）から始めましょう。`,
    };
  }

  if (type === 'pranayama') {
    const list = getActiveBreathwork();
    if (list.length === 0) return null;
    const best = [...list].sort((a, b) => {
      const d = Math.abs(a.defaultDurationMin - wantMin) - Math.abs(b.defaultDurationMin - wantMin);
      if (d !== 0) return d;
      const ai = DIRECT_BREATHWORK_PREFERENCE.indexOf(a.id);
      const bi = DIRECT_BREATHWORK_PREFERENCE.indexOf(b.id);
      return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi);
    })[0];
    return {
      action: { type: 'start_breathwork', targetId: best.id, label: `${best.nameJa}を始める` },
      note: `${best.nameJa}（${best.defaultDurationMin}分）から始めましょう。`,
    };
  }

  return null;
}

/** 「5分」「短く」などから長さを読む。teacherResponseService と会話エンジンで同じものを使う。 */
export function parsePracticeMinutes(text: string): number | null {
  const m = text.match(/(\d+)\s*分/);
  if (m) return parseInt(m[1], 10);
  if (text.includes('短く') || text.includes('短め')) return 5;
  if (text.includes('長め') || text.includes('しっかり')) return 20;
  return null;
}

/** 「瞑想」「呼吸」などから種類を読む。 */
export function parsePracticeType(text: string): string | null {
  if (text.includes('呼吸') || text.includes('プラナヤマ')) return 'pranayama';
  if (text.includes('瞑想') || text.includes('ディアナ')) return 'dhyana';
  if (text.includes('アーサナ') || text.includes('ポーズ') || text.includes('体を動か')) return 'asana';
  return null;
}

/**
 * 2026-12-17: ログイン中はLLMの会話エンジンが答えるため、実践の名前が文中に
 * 無いとボタンが付かず、「瞑想だけ5分」で会話が行き止まりになっていた。
 * 言われた長さと種類から、未ログインのときと同じ実践を決める。
 */
export function pickDirectPracticeFromMessage(
  message: string,
  previous?: { requestedMinutes?: number; requestedType?: string },
): { action: DirectPracticeAction; note?: string; minutes?: number; type?: string } | null {
  const minutes = parsePracticeMinutes(message) ?? previous?.requestedMinutes;
  const type = parsePracticeType(message) ?? previous?.requestedType;
  if (!type) return null;
  const picked = pickDirectPractice(type, minutes);
  return picked ? { ...picked, minutes, type } : null;
}
