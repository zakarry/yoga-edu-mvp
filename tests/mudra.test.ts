import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { MUDRAS, MUDRA_SOURCES, getMudraSource } from '../src/data/mudras';

test('ムドラは22種で、それぞれに図・手の形・注意点・研究の位置づけ・出典がある', () => {
  assert.equal(MUDRAS.length, 22);
  assert.equal(new Set(MUDRAS.map((m) => m.id)).size, 22);
  for (const m of MUDRAS) {
    assert.ok(existsSync(`public${m.image}`), `${m.id}: image`);
    assert.ok(m.shape && m.practice && m.publicDescription && m.time, m.id);
    assert.ok(m.benefits.length >= 1 && m.cautions.length >= 1, m.id);
    // 効用は必ず「研究の位置づけ」と一緒に出す。
    assert.ok(m.research.length > 20, `${m.id}: research`);
    assert.ok(m.sourceIds.length >= 1, m.id);
    for (const id of m.sourceIds) assert.ok(getMudraSource(id), `${m.id}: ${id}`);
    for (const b of m.benefits) for (const id of b.sourceIds) assert.ok(getMudraSource(id), `${m.id}: ${id}`);
  }
});

test('ムドラの出典はhttpsで、公開しない「編集注」と効果の断定を含まない', () => {
  assert.equal(MUDRA_SOURCES.length, 20);
  /*
    2026-12-21: 印刷書籍だけで確認した出典（S19 QCI、S20 ムドラ全書）が入った。
    URLを持たないものは、代わりにISBNで示す。URLがあるなら https であること。
  */
  for (const s of MUDRA_SOURCES) {
    if (s.url) assert.match(s.url, /^https:\/\//, s.id);
    else assert.ok(s.isbn, `${s.id}: URLもISBNも無い`);
  }
  const all = JSON.stringify(MUDRAS);
  assert.doesNotMatch(all, /編集注/);
  // 公開用説明と効用の文は、治る・効くと言い切らない。
  const claims = JSON.stringify(MUDRAS.map((m) => [m.publicDescription, m.benefits.map((b) => b.text)]));
  assert.doesNotMatch(claims, /治る|治す|治ります|改善します|効きます|予防できます/);
});

test('every mudra is tagged with at least one situation, and the stage tiers stay apart', () => {
  for (const m of MUDRAS) {
    assert.ok(m.uses.length > 0, `${m.nameJa} に uses がない`);
  }
  // 「大事な本番前に」は、教材に作用の記載があるものだけ。伝統的用途どまりのものは別の欄。
  const stage = MUDRAS.filter((m) => m.uses.includes('stage')).map((m) => m.id).sort();
  assert.deepEqual(stage, ['adi', 'dhyana', 'jnana', 'nasagra', 'shanmukhi'].sort());
  const traditional = MUDRAS.filter((m) => m.uses.includes('stage-traditional')).map((m) => m.id).sort();
  assert.deepEqual(traditional, ['shunya', 'vayu', 'vyana'].sort());
  // 同じムドラが両方の欄に出ないこと
  for (const m of MUDRAS) {
    assert.ok(!(m.uses.includes('stage') && m.uses.includes('stage-traditional')), `${m.nameJa} が両方の欄にいる`);
  }
  // 静かな場所は、音も見た目も目立たないものだけ。鼻や顔に手をやるものは入れない。
  const quiet = MUDRAS.filter((m) => m.uses.includes('quiet')).map((m) => m.id).sort();
  assert.deepEqual(quiet, ['adi', 'chin'].sort());
});
