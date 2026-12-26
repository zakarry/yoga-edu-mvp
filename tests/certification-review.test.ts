import test from 'node:test';
import assert from 'node:assert/strict';
import { canBulk, current, type ReviewItem } from '../src/certification/QuestionReview';

const base: ReviewItem = {
  id: 'q', version: 2, field: '仕組み', level: '易', text: '見本', choices: ['1', '2'], answer: 0, reasons: ['', ''], safety: false, critical: null, group: null,
  refs: [], figures: [], sources: [{ title: '見本', url: null }], lane: 'easy', tags: ['science'], mine: null, kind: '', note: '', before: null, history: [],
};

test('必須・今回変更・未確認・区分なし・根拠なしの問題は、まとめて承認できない', () => {
  assert.equal(canBulk(base), true);
  for (const over of [{ critical: 'stop' }, { tags: ['science', 'changed'] }, { tags: ['must'] }, { tags: ['open'] }, { tags: [] }, { sources: [] }, { mine: '理由' }] as Partial<ReviewItem>[]) {
    assert.equal(canBulk({ ...base, ...over }), false, JSON.stringify(over));
  }
});

test('版が変わった問題と、承認を取り消した問題は、まだ確かめていない扱いに戻る', () => {
  const ok = { version: 2, decision: 'approve' as const, comment: '', at: 1 };
  assert.equal(current({ ...base, history: [ok] })?.decision, 'approve');
  assert.equal(current({ ...base, version: 3, history: [ok] }), null);
  assert.equal(current({ ...base, history: [ok, { ...ok, decision: 'hold', comment: '承認を取り消した', at: 2 }] }), null);
  assert.equal(current({ ...base, history: [{ ...ok, decision: 'hold', comment: '考え中' }] })?.decision, 'hold');
});
