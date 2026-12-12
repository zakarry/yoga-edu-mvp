// Turns the practice records into what the karte shows as 「ヨガの活動」. Counted facts only — no judgement.
// A day without a record is 「未記録」, not 「していない」: yoga done elsewhere is simply not known here.

export interface ActivityLog { practice_type: string; practice_name?: string | null; created_at: string }
export type ActivityRow = 'asana' | 'pranayama' | 'dhyana';

export interface PracticeActivity {
  /** consecutive days with a record, ending today or yesterday */
  streak: number;
  longestStreak: number;
  /** days with a record in this week (Monday–Sunday) */
  weekDays: number;
  /** Monday..Sunday, true when that kind was recorded that day */
  week: Record<ActivityRow, boolean[]>;
  weekCounts: Record<ActivityRow, number>;
  /** index (0 = Monday) of today in the week */
  todayIndex: number;
  totalDays: number;
  topAsana: string | null;
  /** whole days since the last record; null when there is none */
  daysSinceLast: number | null;
}

const DAY = 86_400_000;
const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

function rowOf(type: string): ActivityRow | null {
  if (type === 'asana' || type === 'sequence') return 'asana';
  if (type === 'pranayama') return 'pranayama';
  if (type === 'dhyana') return 'dhyana';
  return null; // 'program' counts as a practiced day only
}

export function buildPracticeActivity(logs: ActivityLog[], now: Date = new Date()): PracticeActivity {
  const today = startOfDay(now);
  const todayIndex = (today.getDay() + 6) % 7;
  const monday = new Date(today.getTime() - todayIndex * DAY);
  const weekKeys = Array.from({ length: 7 }, (_, i) => dayKey(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i)));

  const days = new Set<string>();
  const week: Record<ActivityRow, boolean[]> = { asana: Array(7).fill(false), pranayama: Array(7).fill(false), dhyana: Array(7).fill(false) };
  const asanaCount = new Map<string, number>();
  let last: Date | null = null;

  for (const log of logs) {
    const at = new Date(log.created_at);
    if (Number.isNaN(at.getTime()) || at.getTime() > now.getTime() + DAY) continue;
    const key = dayKey(at);
    days.add(key);
    if (!last || at > last) last = at;
    const row = rowOf(log.practice_type);
    const wi = weekKeys.indexOf(key);
    if (row && wi >= 0) week[row][wi] = true;
    if (log.practice_type === 'asana' && log.practice_name) asanaCount.set(log.practice_name, (asanaCount.get(log.practice_name) ?? 0) + 1);
  }

  const has = (offset: number) => days.has(dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset)));
  let streak = 0;
  for (let i = has(0) ? 0 : 1; has(i); i++) streak++;

  let longestStreak = 0;
  const sorted = [...days].sort();
  let run = 0;
  let prev: number | null = null;
  for (const key of sorted) {
    const [y, m, d] = key.split('-').map(Number);
    const t = new Date(y, m - 1, d).getTime();
    run = prev !== null && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1;
    longestStreak = Math.max(longestStreak, run);
    prev = t;
  }

  const count = (row: ActivityRow) => week[row].filter(Boolean).length;
  const topAsana = [...asanaCount.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return {
    streak,
    longestStreak,
    weekDays: weekKeys.filter((k) => days.has(k)).length,
    week,
    weekCounts: { asana: count('asana'), pranayama: count('pranayama'), dhyana: count('dhyana') },
    todayIndex,
    totalDays: days.size,
    topAsana,
    daysSinceLast: last ? Math.round((today.getTime() - startOfDay(last).getTime()) / DAY) : null,
  };
}
