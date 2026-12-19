import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildNextStepReason } from '../src/lib/diagnosisNextStep';

const base = { goals: [] as string[], preferredStyles: [] as string[], yogaExperience: '', exerciseHabit: '' };

test('選んだ目的とスタイルから、理由を一文にする', () => {
  assert.equal(
    buildNextStepReason({ ...base, goals: ['瞑想・呼吸法'], preferredStyles: ['ゆったり'] }),
    '「瞑想・呼吸法」を選び、「ゆったり」と答えたからです。',
  );
});

test('多すぎるときは2つまでにする', () => {
  const line = buildNextStepReason({ ...base, goals: ['リラックス', '睡眠改善', '肩こり改善'] });
  assert.equal(line, '「リラックス・睡眠改善」を選んだからです。');
  assert.ok(line && !line.includes('肩こり改善'), '3つ目まで並べている');
});

test('目的もスタイルも無ければ、答えのある項目を使う', () => {
  assert.equal(buildNextStepReason({ ...base, yogaExperience: '未経験' }), 'ヨガ経験を「未経験」と答えたからです。');
  assert.equal(buildNextStepReason({ ...base, exerciseHabit: '週1回程度' }), '運動習慣を「週1回程度」と答えたからです。');
});

test('何も答えていなければ、理由を出さない', () => {
  assert.equal(buildNextStepReason(base), null);
});

test('答えていない項目を理由にしない', () => {
  const line = buildNextStepReason({ ...base, goals: ['リラックス'] });
  assert.ok(line && !line.includes('ヨガ経験'), '答えていない項目が入っている');
  assert.ok(line && !line.includes('運動習慣'));
});
