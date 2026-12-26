import { levelsOf } from './breathingLearningLevels';

/*
  2026-12-26: 「どの学習で使うか（学習区分）」と「使ってよいか（承認）」は別のもの。
  L0（一般公開の範囲）に入っていても、それだけでは公開しない。
  承認の記録が無いもの、途中の記録は、すべて「使わない」にする。

  今は承認された教材が無いので、記録は空。実際の記録はDBに置く予定で、ここは決まりだけを持つ。
  この決まりは、いま表示している教材の公開状態を変えない。
*/

export type UsePurpose = 'public' | 'member' | 'practice' | 'exam' | 'ai';

export interface ApprovalRecord {
  id: string;
  /** 用途ごとに大橋さんが承認したもの。書いていない用途は未承認。 */
  approved: UsePurpose[];
  /** 内容を資料で確かめた。 */
  contentChecked: boolean;
  /** 画像・引用・マークなどの権利を確かめた。 */
  rightsChecked: boolean;
  /** 根拠にした資料。 */
  evidence: string[];
  checkedBy: string;
  checkedOn: string;
  /** 正解がすでに公開されている問題を含む。 */
  answerPublished?: boolean;
}

export type UseDecision = { ok: true } | { ok: false; reason: string };

const no = (reason: string): UseDecision => ({ ok: false, reason });

export function canUse(id: string, purpose: UsePurpose, records: ReadonlyMap<string, ApprovalRecord> = new Map()): UseDecision {
  if (levelsOf(id).length === 0) return no('教材の一覧に無い');
  const r = records.get(id);
  if (!r || r.id !== id) return no('承認の記録が無い');
  if (!r.approved.includes(purpose)) return no('この使い方は未承認');
  if (!r.contentChecked) return no('内容の確認が未了');
  if (!r.rightsChecked) return no('権利の確認が未了');
  if (!r.checkedBy.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(r.checkedOn)) return no('確認した人か日付が無い');
  if ((purpose === 'exam' || purpose === 'ai') && r.evidence.length === 0) return no('根拠の資料が無い');
  if (purpose === 'exam' && r.answerPublished) return no('正解が公開済み');
  if (purpose === 'public' && !levelsOf(id).includes(0)) return no('一般公開の範囲ではない');
  return { ok: true };
}
