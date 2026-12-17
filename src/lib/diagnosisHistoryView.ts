// 診断の結果画面で「今回」と「前回まで」を分ける。
// 2026-12-17: 並び順で先頭を「今回」とみなしていたため、保存が間に合わないと
// 前回の記録を今回として扱い、比較から前回が消えて「初回」と表示されていた。
// 記録IDで見分けることで、保存の速さに左右されないようにする。

export interface HistoryRow {
  id: string;
  date: string;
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
