/**
 * 診断結果の一番上に出す言い回し。
 *
 * 2026-12-19: 「今日のあなたには、瞑想（1分）から。」は読みにくい、
 * 「1分の瞑想から。」のように自然にしたい、というオーナーの指摘。
 * かっこの中が時間のときだけ入れ替える。「セツ・バンダーサナ（橋のポーズ）」
 * のように時間でないものは、そのまま使う。
 */

/** 「1分」「30秒」「3分30秒」。これだけを時間とみなす。 */
const DURATION = /^(?:\d+分(?:\d+秒)?|\d+秒)$/;
const TITLE_WITH_PAREN = /^(.+?)（(.+?)）$/;

export interface NextStepTitle {
  /** 「今日のあなたには、◯◯から。」の◯◯ */
  lead: string;
  /** ボタンの文言 */
  button: string;
}

export function formatNextStepTitle(title: string): NextStepTitle {
  const m = TITLE_WITH_PAREN.exec(title.trim());
  if (m && DURATION.test(m[2])) {
    const lead = `${m[2]}の${m[1]}`;
    return { lead, button: `${lead}を始める` };
  }
  return { lead: title, button: `${title}を始める` };
}

/**
 * 数字と単位の間で改行させないための分割。
 * 「1分の瞑想」→ [{text:'1分', nowrap:true}, {text:'の瞑想'}]
 */
export function splitKeepingUnits(text: string): Array<{ text: string; nowrap: boolean }> {
  const out: Array<{ text: string; nowrap: boolean }> = [];
  const re = /\d+(?:分\d+秒|分|秒|回|ラウンド|日)/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), nowrap: false });
    out.push({ text: m[0], nowrap: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), nowrap: false });
  return out;
}
