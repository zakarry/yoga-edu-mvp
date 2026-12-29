import test from 'node:test';
import assert from 'node:assert/strict';
import { contentHash, makeFile, readFile, sortRecords } from '../supabase/functions/_shared/certificationReviews';
import { canBulk, current, type ReviewItem } from '../src/certification/QuestionReview';

const base: ReviewItem = {
  id: 'q', version: 2, field: '仕組み', level: '易', text: '見本', choices: ['1', '2'], answer: 0, reasons: ['', ''], safety: false, critical: null, group: null,
  refs: [], figures: [], sources: [{ title: '見本', url: null }], lane: 'easy', tags: ['science'], mine: null, kind: '', note: '', before: null, history: [], hash: 'h', checked: null,
};

test('確認の済んでいない必須・今回変更・未確認・区分なし・根拠なしの問題は、まとめて承認できない', () => {
  assert.equal(canBulk(base), true);
  assert.equal(canBulk({ ...base, critical: 'stop', tags: ['must'], checked: '確認ずみ' }), true);
  for (const over of [{ critical: 'stop' }, { tags: ['science', 'changed'] }, { tags: ['open'] }, { tags: [] }, { sources: [] }, { mine: '理由' }] as Partial<ReviewItem>[]) {
    assert.equal(canBulk({ ...base, ...over }), false, JSON.stringify(over));
  }
});

test('版が変わった問題と、承認を取り消した問題は、まだ確かめていない扱いに戻る', () => {
  const ok = { version: 2, decision: 'approve' as const, comment: '', at: 1, by: '見本', hash: 'h' };
  assert.equal(current({ ...base, history: [ok] })?.decision, 'approve');
  assert.equal(current({ ...base, version: 3, history: [ok] }), null);
  assert.equal(current({ ...base, hash: 'x', history: [ok] }), null, '版が同じでも、中身が違う');
  assert.equal(current({ ...base, history: [ok, { ...ok, decision: 'hold', comment: '承認を取り消した', at: 2 }] }), null);
  assert.equal(current({ ...base, history: [{ ...ok, decision: 'hold', comment: '考え中' }] })?.decision, 'hold');
});

test('書き出した記録を戻せる。壊れたファイル、前の版、中身の変わった問題への承認は戻さない', async () => {
  const c = { field: 'A', text: '見本', choices: ['1', '2'], answer: 0, critical: null, group: null, reasons: ['', ''], evidence: ['x'] };
  const hash = await contentHash(c);
  assert.equal(await contentHash({ ...c, extra: 1 } as never), hash);
  for (const over of [{ text: '見本 ' }, { answer: 1 }, { reasons: ['', 'a'] }, { evidence: [] }, { critical: 'stop' }]) assert.notEqual(await contentHash({ ...c, ...over }), hash);
  const rec = (id: string, version: number, at: number, over = {}) => ({ id, version, hash, decision: 'approve' as const, comment: '', by: '見本', at, ...over });
  const all = [rec('a', 2, 3, { decision: 'hold', comment: '承認を取り消した' }), rec('a', 2, 1), rec('b', 1, 2), rec('c', 1, 4), rec('z', 1, 5)];
  const text = JSON.stringify(await makeFile(all, 100));
  const back = await readFile(text);
  assert.deepEqual(back.map((r) => r.at), [1, 2, 3, 4, 5]);
  const r = sortRecords(back, [{ id: 'a', version: 2, hash }, { id: 'b', version: 2, hash }, { id: 'c', version: 1, hash: 'f'.repeat(64) }]);
  assert.deepEqual([r.use.map((x) => x.at), r.old, r.changed, r.unknown, r.same], [[1, 3], 1, 1, 1, 0]);
  assert.equal(sortRecords(back, [{ id: 'a', version: 2, hash }], r.use).same, 2, '2回戻しても増えない');
  // 取り消しが最後なら、承認ではなく「まだ」に戻る。
  assert.equal(current({ ...base, id: 'a', hash, history: r.use }), null);
  for (const bad of ['', '{}', text.replace('"hold"', '"approve"'), text.replace('"version":2', '"version":3'), JSON.stringify({ v: 1, history: {} })]) await assert.rejects(readFile(bad), Error);
});
