import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { TOE_COURSES, TOE_PRACTICES, TOE_SOURCES, getToeSource, toeCourseTotalSec } from '../src/data/toeYoga';

test('足指yogaは6つの動きで、それぞれに図・手順・研究の位置づけ・注意点・出典がある', () => {
  assert.equal(TOE_PRACTICES.length, 6);
  for (const p of TOE_PRACTICES) {
    assert.ok(existsSync(`public${p.image}`), `${p.id}: image`);
    assert.ok(p.steps && p.benefit && p.dose && p.intro && p.publicDescription, p.id);
    assert.ok(p.research.length > 20, `${p.id}: research`);
    assert.ok(p.cautions.length >= 2 && p.sourceIds.length >= 1, p.id);
    for (const id of [...p.sourceIds, ...p.benefitSourceIds]) assert.ok(getToeSource(id), `${p.id}: ${id}`);
  }
  for (const s of TOE_SOURCES) assert.match(s.url, /^https:\/\//, s.id);
  assert.doesNotMatch(JSON.stringify([TOE_PRACTICES, TOE_COURSES]), /編集メモ/);
});

test('足指yogaの3コースは60秒・180秒・90秒で、どれも導入案としての位置づけを持つ', () => {
  assert.deepEqual(TOE_COURSES.map((c) => [c.id, toeCourseTotalSec(c)]), [['train', 60], ['wakagaeri', 180], ['balance', 90]]);
  for (const c of TOE_COURSES) {
    assert.ok(c.purpose && c.environment && c.basis && c.closing && c.cautions.length >= 2, c.id);
    for (const p of c.parts) assert.ok(existsSync(`public${p.image}`), `${c.id}: ${p.title}`);
  }
  // 「若返り」は企画名。このコースだけで若返りや転倒の減少を確認したものではない、と画面に出す。
  assert.match(TOE_COURSES[1].basis, /企画名/);
  assert.match(TOE_COURSES[1].basis, /確認したものではない/);
  assert.match(TOE_COURSES[2].cautions.join(' '), /揺れる乗り物ではバランスポーズへ移行しない/);
});
