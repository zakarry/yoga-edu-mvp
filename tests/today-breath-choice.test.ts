import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTodaySteps, DEFAULT_TODAY_BREATH_ID } from '../src/lib/todayPractice';
import { getBreathworkEntry } from '../src/lib/breathworkCatalog';

// 2026-12-20: 今日の実践の3番目の呼吸を選べるようにした。
// アーサナ → 呼吸 → クンバカ → 瞑想 の形は変えない、というのがオーナーの条件。

test('既定では完全呼吸のまま（これまでと同じ）', () => {
  const steps = buildTodaySteps('mountain-pose');
  assert.equal(steps[2].id, DEFAULT_TODAY_BREATH_ID);
  assert.equal(steps[2].label, '完全呼吸');
  assert.equal(steps[2].nextAudioKey, 'voice-today-next-complete-breath');
});

test('選んだ呼吸に入れ替わる', () => {
  const steps = buildTodaySteps('mountain-pose', 'brahmari');
  assert.equal(steps[2].kind, 'breath');
  assert.equal(steps[2].id, 'brahmari');
  assert.equal(steps[2].label, getBreathworkEntry('brahmari')?.nameJa);
});

test('入れ替えても、クンバカと瞑想はそのまま', () => {
  const steps = buildTodaySteps('mountain-pose', 'brahmari');
  assert.deepEqual(steps.map((s) => s.kind), ['sukshma', 'asana', 'breath', 'breath', 'meditation']);
  assert.equal(steps[3].id, 'box-breathing');
  assert.equal(steps[4].id, 'susokukan-5min');
  assert.equal(steps.length, 5);
});

test('録音にない呼吸では、違う名前を読み上げないよう案内の音声を付けない', () => {
  const steps = buildTodaySteps('mountain-pose', 'brahmari');
  assert.equal(steps[2].nextAudioKey, undefined);
});

test('知らない呼吸や休止中のものは、完全呼吸に戻す', () => {
  const unknown = buildTodaySteps('mountain-pose', 'no-such-breath');
  assert.equal(unknown[2].id, DEFAULT_TODAY_BREATH_ID);
  assert.equal(unknown[2].nextAudioKey, 'voice-today-next-complete-breath');
});
