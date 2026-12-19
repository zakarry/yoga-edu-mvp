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
  /** asana names, most practiced first (up to 3) */
  topAsanas: string[];
  /** whole days since the last record; null when there is none */
  daysSinceLast: number | null;
  /** 2026-12-19: カルテの一番上に「前回の実践」を出すため。記録が無ければ null。 */
  lastPractice: LastPractice | null;
}

export interface LastPractice {
  /** 月・火…日 */
  weekdayJa: string;
  /** その日に記録のあった種類。アーサナ→呼吸→瞑想の順。 */
  kinds: ActivityRow[];
  /** 今日からの日数。0 は今日。 */
  daysAgo: number;
}

export const WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'];
export const ROW_LABEL_JA: Record<ActivityRow, string> = { asana: 'アーサナ', pranayama: '呼吸', dhyana: '瞑想' };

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

  // 前回の実践。最後に記録のあった日と、その日に行った種類。
  let lastPractice: LastPractice | null = null;
  if (last) {
    const lastDay = startOfDay(last);
    const lastKey = dayKey(lastDay);
    const kinds: ActivityRow[] = [];
    for (const log of logs) {
      const at = new Date(log.created_at);
      if (Number.isNaN(at.getTime()) || dayKey(at) !== lastKey) continue;
      const row = rowOf(log.practice_type);
      if (row && !kinds.includes(row)) kinds.push(row);
    }
    const order: ActivityRow[] = ['asana', 'pranayama', 'dhyana'];
    lastPractice = {
      weekdayJa: WEEKDAY_JA[lastDay.getDay()],
      kinds: order.filter((r) => kinds.includes(r)),
      daysAgo: Math.round((today.getTime() - lastDay.getTime()) / DAY),
    };
  }

  const count = (row: ActivityRow) => week[row].filter(Boolean).length;
  const ranked = [...asanaCount.entries()].sort((a, b) => b[1] - a[1]).map(([name]) => name);
  return {
    streak,
    longestStreak,
    weekDays: weekKeys.filter((k) => days.has(k)).length,
    week,
    weekCounts: { asana: count('asana'), pranayama: count('pranayama'), dhyana: count('dhyana') },
    todayIndex,
    totalDays: days.size,
    topAsana: ranked[0] ?? null,
    topAsanas: ranked.slice(0, 3),
    daysSinceLast: last ? Math.round((today.getTime() - startOfDay(last).getTime()) / DAY) : null,
    lastPractice,
  };
}

// ── 週の目標 ──
// The member's own goal for the week ("週2日"). Kept on this phone: it is about their own practice, so it does not
// depend on the AI先生 setting, and it is not sent to AI先生.

const GOAL_KEY = 'yogai-weekly-goal-v1';
export const WEEKLY_GOAL_CHOICES = [1, 2, 3, 5, 7] as const;

export function loadWeeklyGoal(): number | null {
  try {
    const n = Number(localStorage.getItem(GOAL_KEY));
    return (WEEKLY_GOAL_CHOICES as readonly number[]).includes(n) ? n : null;
  } catch {
    return null;
  }
}

export function saveWeeklyGoal(days: number | null): void {
  try {
    if (days === null) localStorage.removeItem(GOAL_KEY);
    else localStorage.setItem(GOAL_KEY, String(days));
  } catch {
    // ignore
  }
}

export function weeklyGoalLabel(days: number): string {
  return days === 7 ? '毎日' : `週${days}日`;
}

/** Counted fact about this week against the member's own goal. No praise, no blame. */
export function weeklyGoalText(goal: number | null, weekDays: number): string | null {
  if (!goal) return null;
  if (weekDays >= goal) return `今週は${weekDays}日。自分で決めた目標（${weeklyGoalLabel(goal)}）に届きました。`;
  return `今週は${weekDays}日 / 目標 ${weeklyGoalLabel(goal)}。`;
}
