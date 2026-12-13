import test from 'node:test';
import assert from 'node:assert/strict';
import { BANDHAS, BANDHA_SOURCES } from '../src/data/bandhas';

test('バンダは3つとマハー・バンダで、それぞれに古典の典拠と「行わない人」がある', () => {
  assert.deepEqual(BANDHAS.map((b) => b.id), ['mula', 'uddiyana', 'jalandhara', 'maha']);
  for (const b of BANDHAS) {
    assert.match(b.classicRef, /^B2 第3章\d+〜\d+節$/, b.id);
    assert.ok(b.classic && b.avoid.length >= 2 && b.trainNote, b.id);
  }
  // 行わない人：資料どおり、4つすべてに高血圧と心臓の病気が入っている。
  for (const b of BANDHAS) assert.match(b.avoid.join(' '), /高血圧.*心臓の病気/, b.id);
  assert.match(BANDHAS.find((b) => b.id === 'uddiyana')!.avoid.join(' '), /妊娠中/);
  assert.match(BANDHAS.find((b) => b.id === 'maha')!.avoid.join(' '), /妊娠中/);
  assert.equal(BANDHAS.find((b) => b.id === 'maha')!.trainNote, '電車では行いません。');
  assert.deepEqual(BANDHA_SOURCES.map((s) => s.id), ['B1', 'B2']);
});

test('バンダの説明は、体や病気への効果を言わない', () => {
  const text = JSON.stringify(BANDHAS.map((b) => [b.classic, b.tradition, b.trainNote]));
  assert.doesNotMatch(text, /糖尿|便秘|うつ|甲状腺|免疫|若返|治る|治す|効く|改善/);
});
