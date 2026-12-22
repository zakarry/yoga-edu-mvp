/**
 * 2026-12-23: イベント詳細に出す値の整え方。
 *
 * 詳細画面は開催時刻・会場・参加費・申込先を「詳細情報は掲載準備中」という
 * 固定の文字で出していた。主催者が入力しても画面に出ず、誰も申し込めなかった。
 * 入力された分だけを出し、無いものだけ「未登録」と言う。
 */
export interface EventTimeInput {
  startTime?: string;
  endTime?: string;
}

export function formatEventTime(item: EventTimeInput): string {
  const start = item.startTime?.trim();
  const end = item.endTime?.trim();
  if (start && end) return `${start} 〜 ${end}`;
  if (start) return `${start} 〜`;
  if (end) return `〜 ${end}`;
  return '未登録';
}
