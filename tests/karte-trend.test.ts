import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildPracticeTrendLine } from '../src/lib/karteTrend';
import { buildPracticeActivity } from '../src/lib/practiceActivity';

const NOW = new Date('2026-12-19T12:00:00+09:00');
const at = (daysAgo: number, type: string) => ({
  practice_type: type,
  created_at: new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString(),
});

test('記録が少なければ、変化は言わない', () => {
  assert.equal(buildPracticeTrendLine([], NOW), null);
  assert.equal(buildPracticeTrendLine([at(1, 'pranayama'), at(2, 'pranayama')], NOW), null);
});

test('記録が短い期間に固まっていても、変化とは言わない', () => {
  const logs = [0, 1, 2, 3, 4, 5].map((d) => at(d, 'pranayama'));
  assert.equal(buildPracticeTrendLine(logs, NOW), null);
});

test('呼吸から始めて瞑想が増えたら、そう言う', () => {
  const logs = [
    ...[40, 38, 36, 34].map((d) => at(d, 'pranayama')),
    ...[6, 4, 2].map((d) => at(d, 'pranayama')),
    ...[5, 3, 1].map((d) => at(d, 'dhyana')),
  ];
  assert.equal(buildPracticeTrendLine(logs, NOW), '呼吸から始めて、最近は瞑想も続けています。');
});

test('ずっと同じなら、続けていると言う', () => {
  const logs = [40, 38, 30, 20, 6, 4, 2].map((d) => at(d, 'pranayama'));
  assert.equal(buildPracticeTrendLine(logs, NOW), '呼吸を続けています。');
});

test('前回の実践を、曜日と種類で持つ', () => {
  const a = buildPracticeActivity([at(2, 'pranayama'), at(2, 'dhyana'), at(9, 'asana')], NOW);
  assert.equal(a.lastPractice?.daysAgo, 2);
  assert.equal(a.lastPractice?.weekdayJa, '木'); // 2026-12-19は土曜。2日前は木曜。
  assert.deepEqual(a.lastPractice?.kinds, ['pranayama', 'dhyana']);
});

test('記録が無ければ、前回の実践も無い', () => {
  assert.equal(buildPracticeActivity([], NOW).lastPractice, null);
});

// 2026-12-19: 同じ日に何回やっても「今週練習した日」は1日。
test('同じ日に複数回やっても、今週練習した日は1日', () => {
  const sameDay = [at(0, 'asana'), at(0, 'pranayama'), at(0, 'dhyana')];
  const a = buildPracticeActivity(sameDay, NOW);
  assert.equal(a.weekDays, 1);
  assert.equal(a.totalDays, 1);
  assert.deepEqual(a.lastPractice?.kinds, ['asana', 'pranayama', 'dhyana']);
});

test('別の日ならその日数だけ数える', () => {
  const a = buildPracticeActivity([at(0, 'asana'), at(0, 'asana'), at(1, 'asana')], NOW);
  assert.equal(a.weekDays, 2);
});
