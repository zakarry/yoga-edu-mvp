import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractQueryTerms } from '../src/lib/knowledgeQueryTerms';

// 2026-12-17: 実機で「瞑想だけ5分」と言うと、参考教材に「サーフィン」「ゴルフ」
// 「サッカー」が出ていた。「だけ」が中身の一致として数えられ、「瞑想」と合わせて
// 2語一致になり、どの長文教材でも点が付いていたため。
test('「だけ」のような話題を持たない言葉は数えない', () => {
  assert.deepEqual(extractQueryTerms('瞑想だけ5分'), ['瞑想']);
  assert.deepEqual(extractQueryTerms('呼吸だけ5分'), ['呼吸']);
});

test('話題を持つ言葉は残す', () => {
  assert.deepEqual(extractQueryTerms('完全呼吸とは'), ['完全', '呼吸']);
  assert.ok(extractQueryTerms('ブラーマリーはどんなとき').includes('ブラーマリー'));
  assert.ok(extractQueryTerms('肩が重い').includes('重い'));
  assert.ok(extractQueryTerms('腰に効くポーズはありますか').includes('効く'));
});

test('ひらがなの体の言葉も残す', () => {
  // 「むくみ」「ねじり」などは止め言葉にしない（ひらがな一律では落としていた）。
  assert.ok(extractQueryTerms('むくみをとりたい').some((t) => t.startsWith('むく')));
  assert.ok(extractQueryTerms('ねじりのポーズ').some((t) => t.startsWith('ねじ')));
});

test('言い回しだけの質問からは語が残らない', () => {
  assert.deepEqual(extractQueryTerms('どんなときですか'), []);
  assert.deepEqual(extractQueryTerms('これについて教えてください'), []);
});

test('1文字の語は数えない', () => {
  assert.ok(!extractQueryTerms('腰が痛い').includes('腰'));
});
