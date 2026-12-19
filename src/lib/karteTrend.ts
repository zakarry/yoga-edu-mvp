/**
 * カルテ「いまの自分」に出す、記録から言える一文。
 *
 * 2026-12-19: 記録が十分なときだけ、実際の記録から言えることを書く。
 * 推測はしない。記録が少なければ何も言わない。
 */
import { ROW_LABEL_JA, type ActivityLog, type ActivityRow } from './practiceActivity';

const DAY = 86_400_000;
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const ORDER: ActivityRow[] = ['asana', 'pranayama', 'dhyana'];

function rowOf(type: string): ActivityRow | null {
  if (type === 'asana' || type === 'sequence') return 'asana';
  if (type === 'pranayama') return 'pranayama';
  if (type === 'dhyana') return 'dhyana';
  return null;
}

/** これだけ記録があって初めて「変化」と言える。少ないうちは何も言わない。 */
export const TREND_MIN_DAYS = 6;
/** 前半と後半を分ける窓（日）。 */
export const TREND_WINDOW_DAYS = 14;

function label(kinds: ActivityRow[]): string {
  return ORDER.filter((k) => kinds.includes(k)).map((k) => ROW_LABEL_JA[k]).join('と');
}

/**
 * 記録から言える変化を一文で返す。言えることが無ければ null。
 * 「呼吸から始めて、最近は瞑想も続けています。」のような形。
 */
export function buildPracticeTrendLine(logs: ActivityLog[], now: Date = new Date()): string | null {
  const valid = logs
    .map((l) => ({ at: new Date(l.created_at), row: rowOf(l.practice_type) }))
    .filter((l) => !Number.isNaN(l.at.getTime()) && l.at.getTime() <= now.getTime() + DAY && l.row)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  if (valid.length === 0) return null;

  const days = new Set(valid.map((l) => dayKey(l.at)));
  if (days.size < TREND_MIN_DAYS) return null;

  const first = valid[0].at.getTime();
  const recentFrom = now.getTime() - TREND_WINDOW_DAYS * DAY;
  // 前半と後半が重なるほど記録が短いときは、変化とは言えない。
  if (recentFrom <= first) return null;

  const early = new Set<ActivityRow>();
  const recent = new Set<ActivityRow>();
  for (const l of valid) {
    if (l.at.getTime() < first + TREND_WINDOW_DAYS * DAY) early.add(l.row!);
    if (l.at.getTime() >= recentFrom) recent.add(l.row!);
  }
  if (recent.size === 0) return null;

  const kept = [...recent].filter((k) => early.has(k));
  const added = [...recent].filter((k) => !early.has(k));

  if (kept.length > 0 && added.length > 0) {
    return `${label(kept)}から始めて、最近は${label(added)}も続けています。`;
  }
  if (added.length > 0 && kept.length === 0) {
    return `最近は${label(added)}を続けています。`;
  }
  if (kept.length > 0 && added.length === 0) {
    return `${label(kept)}を続けています。`;
  }
  return null;
}
