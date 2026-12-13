import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { TOE_COURSES, TOE_PRACTICES, TOE_SOURCES, getToePractice, getToeSource, toeCourseTotalSec } from '../src/data/toeYoga';

test('足指yogaは6つの練習で、それぞれに手順・研究の位置づけ・注意点・出典がある', () => {
  assert.equal(TOE_PRACTICES.length, 6);
  for (const p of TOE_PRACTICES) {
    assert.ok(p.steps && p.benefit && p.dose && p.intro && p.publicDescription, p.id);
    assert.ok(p.research.length > 20, `${p.id}: research`);
    assert.ok(p.cautions.length >= 2 && p.sourceIds.length >= 1, p.id);
    for (const id of [...p.sourceIds, ...p.benefitSourceIds]) assert.ok(getToeSource(id), `${p.id}: ${id}`);
  }
  for (const s of TOE_SOURCES) assert.match(s.url, /^https:\/\//, s.id);
  assert.doesNotMatch(JSON.stringify([TOE_PRACTICES, TOE_COURSES]), /編集メモ/);
});

test('工程図は11枚そろい、見出しと説明は画面側の文字として持つ', () => {
  const frames = TOE_PRACTICES.flatMap((p) => p.frames);
  assert.equal(frames.length, 11);
  assert.deepEqual(TOE_PRACTICES.map((p) => p.frames.length), [3, 1, 1, 2, 3, 1]);
  for (const p of TOE_PRACTICES) {
    assert.deepEqual(p.frames.map((f) => f.no), p.frames.map((_, i) => i + 1), p.id);
    for (const f of p.frames) {
      assert.ok(existsSync(`public${f.image}`), `${p.id}: ${f.image}`);
      // 図に文字を焼き込まない代わりに、画面に出す文字をデータで持つ。
      assert.ok(f.heading && f.description && f.alt && f.viewNote, `${p.id}: ${f.no}`);
      for (const legend of f.colorLegend) assert.match(legend, /^#[0-9A-F]{6}：/, legend);
    }
  }
});

test('足指yogaの3コースは60秒・180秒・90秒で、どれも導入案としての位置づけを持つ', () => {
  assert.deepEqual(TOE_COURSES.map((c) => [c.id, toeCourseTotalSec(c)]), [['train', 60], ['wakagaeri', 180], ['balance', 90]]);
  for (const c of TOE_COURSES) {
    assert.ok(c.purpose && c.environment && c.basis && c.closing && c.cautions.length >= 2, c.id);
    // どの工程も、対応する練習の図を出せる。
    for (const p of c.parts) assert.ok((getToePractice(p.practiceId)?.frames.length ?? 0) > 0, `${c.id}: ${p.title}`);
  }
  // 「若返り」は企画名。このコースだけで若返りや転倒の減少を確認したものではない、と画面に出す。
  assert.match(TOE_COURSES[1].basis, /企画名/);
  assert.match(TOE_COURSES[1].basis, /確認したものではない/);
  assert.match(TOE_COURSES[2].cautions.join(' '), /揺れる乗り物ではバランスポーズへ移行しない/);
});
