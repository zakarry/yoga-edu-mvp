// 診断の結果画面で「今回」と「前回まで」を分ける。
// 2026-12-17: 並び順で先頭を「今回」とみなしていたため、保存が間に合わないと
// 前回の記録を今回として扱い、比較から前回が消えて「初回」と表示されていた。
// 記録IDで見分けることで、保存の速さに左右されないようにする。

export interface HistoryRow {
  id: string;
  /** 表示用の日付。年をまたぐ記録には年を付ける。 */
  date: string;
  /** 元の日時（ISO）。間がどれだけ空いたかを見るために持つ。 */
  createdAt?: string;
  issue: string;
  style: string;
  match: number;
}

export interface HistoryView {
  /** 今回の記録。保存できていない・見つからないときは undefined */
  current: HistoryRow | undefined;
  /** 前回までの記録（新しい順、最大3件） */
  previous: HistoryRow[];
  /** 見出しに出す回数 */
  visitCount: number;
}

export function buildHistoryView(
  pastRecords: HistoryRow[],
  currentRecordId: string | null,
  demoRows: HistoryRow[] = [],
): HistoryView {
  if (pastRecords.length === 0) {
    return { current: undefined, previous: demoRows, visitCount: demoRows.length > 0 ? 2 : 1 };
  }
  const current = currentRecordId ? pastRecords.find((r) => r.id === currentRecordId) : undefined;
  const previous = pastRecords.filter((r) => r.id !== currentRecordId).slice(0, 3);
  return { current, previous, visitCount: pastRecords.length };
}

/**
 * 前回からどれだけ空いたか（月数）。古い記録を「少し前へ進んだ」と
 * 並べると、間の時間が無かったことになってしまう。
 * 2026-12-17: グロックの文書が挙げていた「データが古い場合」の扱い。
 */
export const STALE_PREVIOUS_DAYS = 180;

export function monthsSince(createdAt: string | undefined, now: Date = new Date()): number | null {
  if (!createdAt) return null;
  const then = new Date(createdAt);
  if (Number.isNaN(then.getTime())) return null;
  const days = (now.getTime() - then.getTime()) / 86400000;
  if (days < STALE_PREVIOUS_DAYS) return null;
  return Math.max(6, Math.round(days / 30));
}

/** 年をまたいだ記録には年を付ける。「7月15日」だけだと去年のものが今年に見える。 */
export function formatRecordDate(iso: string, now: Date = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString('ja-JP', sameYear
    ? { month: 'long', day: 'numeric' }
    : { year: 'numeric', month: 'long', day: 'numeric' });
}
