import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPracticeActivity } from '../src/lib/practiceActivity';

const at = (y: number, m: number, d: number, h = 9) => new Date(y, m - 1, d, h).toISOString();
// 2026-12-12 is a Saturday; that week is Mon 12/7 – Sun 12/13.
const now = new Date(2026, 11, 12, 21, 0);

test('ヨガの活動：今週の日数、種類ごとの曜日、連続日数を記録から数える', () => {
  const a = buildPracticeActivity([
    { practice_type: 'asana', practice_name: '立ち木のポーズ', created_at: at(2026, 12, 12) },
    { practice_type: 'pranayama', practice_name: '完全呼吸', created_at: at(2026, 12, 12) },
    { practice_type: 'dhyana', practice_name: '数息観', created_at: at(2026, 12, 12) },
    { practice_type: 'asana', practice_name: '立ち木のポーズ', created_at: at(2026, 12, 11) },
    { practice_type: 'asana', practice_name: '山のポーズ', created_at: at(2026, 12, 10) },
    { practice_type: 'pranayama', practice_name: 'Box Breathing', created_at: at(2026, 12, 7) },
    { practice_type: 'asana', practice_name: '山のポーズ', created_at: at(2026, 12, 1) },
  ], now);
  assert.equal(a.streak, 3);
  assert.equal(a.weekDays, 4);
  assert.deepEqual(a.week.asana, [false, false, false, true, true, true, false]);
  assert.deepEqual(a.week.pranayama, [true, false, false, false, false, true, false]);
  assert.deepEqual(a.weekCounts, { asana: 3, pranayama: 2, dhyana: 1 });
  assert.equal(a.todayIndex, 5);
  assert.equal(a.totalDays, 5);
  assert.equal(a.longestStreak, 3);
  assert.equal(a.topAsana, '立ち木のポーズ');
  assert.equal(a.daysSinceLast, 0);
});

test('同じ日に何度行っても1日。今日の実践の5ステップで日数が増えない', () => {
  const logs = ['asana', 'pranayama', 'pranayama', 'dhyana', 'asana'].map((practice_type) => ({ practice_type, practice_name: 'x', created_at: at(2026, 12, 12) }));
  const a = buildPracticeActivity(logs, now);
  assert.equal(a.totalDays, 1);
  assert.equal(a.weekDays, 1);
  assert.equal(a.streak, 1);
  // 同じ日に3種類行えば、実践日数は1日で、3つの行すべてに印が付く
  for (const row of ['asana', 'pranayama', 'dhyana'] as const) assert.deepEqual(a.week[row], [false, false, false, false, false, true, false], row);
  assert.deepEqual(a.weekCounts, { asana: 1, pranayama: 1, dhyana: 1 });
});

test('今日まだ行っていなくても、昨日までの連続は続いている。間が空いたら0で、これまでの記録は残る', () => {
  const yesterday = buildPracticeActivity([{ practice_type: 'asana', created_at: at(2026, 12, 11) }, { practice_type: 'asana', created_at: at(2026, 12, 10) }], now);
  assert.equal(yesterday.streak, 2);
  const gap = buildPracticeActivity([{ practice_type: 'asana', created_at: at(2026, 12, 1) }, { practice_type: 'asana', created_at: at(2026, 11, 30) }], now);
  assert.equal(gap.streak, 0);
  assert.equal(gap.longestStreak, 2);
  assert.equal(gap.totalDays, 2);
  assert.equal(gap.daysSinceLast, 11);
});

test('記録がないときは、すべて0（未記録）', () => {
  const a = buildPracticeActivity([], now);
  assert.equal(a.streak, 0);
  assert.equal(a.totalDays, 0);
  assert.equal(a.daysSinceLast, null);
  assert.equal(a.topAsana, null);
});

test('AI先生のプログラムは練習した日に数え、太陽礼拝はアーサナの行に入る', () => {
  const a = buildPracticeActivity([{ practice_type: 'program', created_at: at(2026, 12, 8) }, { practice_type: 'sequence', created_at: at(2026, 12, 9) }], now);
  assert.equal(a.weekDays, 2);
  assert.deepEqual(a.week.asana, [false, false, true, false, false, false, false]);
});

test('週の目標は、達した日も届いていない日も、数えた事実だけを言う', async () => {
  const { weeklyGoalText } = await import('../src/lib/practiceActivity');
  assert.equal(weeklyGoalText(null, 3), null);
  assert.equal(weeklyGoalText(3, 1), '今週は1日 / 目標 週3日。');
  assert.equal(weeklyGoalText(7, 2), '今週は2日 / 目標 毎日。');
  assert.equal(weeklyGoalText(3, 3), '今週は3日。自分で決めた目標（週3日）に届きました。');
  assert.equal(weeklyGoalText(2, 5), '今週は5日。自分で決めた目標（週2日）に届きました。');
  for (const text of [weeklyGoalText(3, 0), weeklyGoalText(3, 3)]) {
    assert.doesNotMatch(text ?? '', /足りません|サボ|がんばり|残念|もっと/);
  }
});

test('私の定番：よく行うアーサナを多い順に3つまで', () => {
  const logs = [
    ...Array(3).fill(0).map(() => ({ practice_type: 'asana', practice_name: '山のポーズ', created_at: at(2026, 12, 10) })),
    ...Array(2).fill(0).map(() => ({ practice_type: 'asana', practice_name: '立ち木のポーズ', created_at: at(2026, 12, 9) })),
    { practice_type: 'asana', practice_name: '三角のポーズ', created_at: at(2026, 12, 8) },
    { practice_type: 'asana', practice_name: 'チャイルドポーズ', created_at: at(2026, 12, 7) },
    { practice_type: 'pranayama', practice_name: '完全呼吸', created_at: at(2026, 12, 7) },
  ];
  const a = buildPracticeActivity(logs, now);
  // 同数のときは、記録の新しいほう（配列の前のほう）を先に出す
  assert.deepEqual(a.topAsanas, ['山のポーズ', '立ち木のポーズ', '三角のポーズ']);
  assert.equal(a.topAsana, '山のポーズ');
});
