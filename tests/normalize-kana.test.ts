import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeInput } from '../src/services/safetyAndIntent';

test('カタカナはすべてひらがなに直る（ラ行の取りこぼしがない）', () => {
  assert.equal(normalizeInput('ストレス'), 'すとれす');
  assert.equal(normalizeInput('リラックス'), 'りらっくす');
  assert.equal(normalizeInput('プラーナーヤーマ'), 'ぷらなやま');
  assert.equal(normalizeInput('マインドフルネス'), 'まいんどふるねす');
  assert.equal(normalizeInput('イライラ'), 'いらいら');
});

test('カタカナが1文字も残らない', () => {
  const kana = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン'
    + 'ガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポャュョッァィゥェォヮ';
  const out = normalizeInput(kana);
  const left = [...out].filter((c) => /[ァ-ヶ]/.test(c));
  assert.deepEqual(left, [], `ひらがなに直らなかった文字: ${left.join('')}`);
});
