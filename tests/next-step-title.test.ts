import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatNextStepTitle, splitKeepingUnits } from '../src/lib/nextStepTitle';

test('かっこの中が時間なら、前に出して自然にする', () => {
  assert.deepEqual(formatNextStepTitle('瞑想（1分）'), { lead: '1分の瞑想', button: '1分の瞑想を始める' });
  assert.deepEqual(formatNextStepTitle('数息観（5分）').lead, '5分の数息観');
  assert.deepEqual(formatNextStepTitle('Yoga Nidra（3分30秒）').lead, '3分30秒のYoga Nidra');
});

test('かっこの中が時間でなければ、そのまま使う', () => {
  assert.deepEqual(formatNextStepTitle('セツ・バンダーサナ（橋のポーズ）'), {
    lead: 'セツ・バンダーサナ（橋のポーズ）',
    button: 'セツ・バンダーサナ（橋のポーズ）を始める',
  });
  assert.equal(formatNextStepTitle('山のポーズ').lead, '山のポーズ');
});

test('数字と単位は、ひとかたまりにして改行させない', () => {
  assert.deepEqual(splitKeepingUnits('1分の瞑想'), [
    { text: '1分', nowrap: true },
    { text: 'の瞑想', nowrap: false },
  ]);
  assert.deepEqual(splitKeepingUnits('3分30秒のYoga Nidra')[0], { text: '3分30秒', nowrap: true });
  assert.deepEqual(splitKeepingUnits('山のポーズ'), [{ text: '山のポーズ', nowrap: false }]);
});
