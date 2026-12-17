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
  // 「完全呼吸」はまとまりとしても拾う（辞書に無い語への手当て）。
  assert.deepEqual(extractQueryTerms('完全呼吸とは'), ['完全', '呼吸', '完全呼吸']);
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

// --- 採用する点数の下限 ---
import { pickKnowledgeThreshold, KNOWLEDGE_MIN_SCORE } from '../src/lib/knowledgeQueryTerms';
import { readFileSync } from 'node:fs';

test('題名の一致があるときは、そこだけを採る', () => {
  assert.equal(pickKnowledgeThreshold([95, 67, 40]), 90);
  assert.equal(pickKnowledgeThreshold([100, 60]), 90);
});

test('題名の一致が無ければ60点まで下げる（40点では下げない）', () => {
  assert.equal(pickKnowledgeThreshold([67, 40, 0]), 60);
  assert.equal(pickKnowledgeThreshold([]), 60);
  assert.equal(KNOWLEDGE_MIN_SCORE, 60);
});

test('「本文のどこかに含まれる」だけの40点は採らない', () => {
  // 2026-12-17以前は通過点が40点で、「瞑想」の一語でも長文教材が3件採られていた。
  const scores = [40, 40, 40];
  const threshold = pickKnowledgeThreshold(scores);
  assert.equal(scores.filter((s) => s >= threshold).length, 0);
});

test('前のやりとりの題名（60点）は残す', () => {
  const scores = [60, 40];
  const threshold = pickKnowledgeThreshold(scores);
  assert.deepEqual(scores.filter((s) => s >= threshold), [60]);
});

test('検索側がこの判定を使っている', () => {
  const src = readFileSync('src/services/conversationKnowledge.ts', 'utf8');
  assert.match(src, /pickKnowledgeThreshold\(ranked\.map\(r=>r\.score\)\)/);
  assert.doesNotMatch(src, /\?\s*90\s*:\s*40/, '古い通過点が残っていない');
});

// --- 当てはめ教材（競技・場面への応用）の扱い ---
import { isAppliedEntry, isSubjectLikeTerm, hasDistinctiveHit } from '../src/lib/knowledgeQueryTerms';

test('競技への当てはめ教材は、本文の語では引っぱらない', () => {
  assert.equal(isAppliedEntry('wellness'), true, 'サーフィン・ゴルフ等');
  for (const c of ['pranayama', 'dhyana', 'asana', 'philosophy', 'breathwork', 'yoga_history', 'physiology']) {
    assert.equal(isAppliedEntry(c), false, c);
  }
  assert.equal(isAppliedEntry(undefined), false);
});

test('主題になりうる語だけを特徴語として見る', () => {
  assert.equal(isSubjectLikeTerm('クンバカ'), true, 'カタカナ3文字以上');
  assert.equal(isSubjectLikeTerm('瞑想'), true, '漢字2文字以上');
  assert.equal(isSubjectLikeTerm('ゆる'), false, 'ひらがな');
  assert.equal(isSubjectLikeTerm('ラン'), false, 'カタカナ2文字は短い');
});

test('「クンバカ」は、当てはめを除くと2件なので特徴語になる', () => {
  // 本番の実データに合わせた形：プラーナーヤーマ2件に出て、スポーツ10件は数えない。
  const 教材 = ['…クンバカ…', '…クンバカ…', '…呼吸…', '…瞑想…', '…アーサナ…'];
  assert.equal(hasDistinctiveHit(['クンバカ'], 教材), true);
});

test('「瞑想」のように広く出てくる語は特徴語にしない', () => {
  const 教材 = Array.from({ length: 6 }, () => '…瞑想…');
  assert.equal(hasDistinctiveHit(['瞑想'], 教材), false, '6件に出てくる');
});

test('辞書に無い語も、まとまりとして拾う', () => {
  // 「クンバカ」は分かち書きで「クン」「バカ」に割れ、「数息観」は1文字ずつになる。
  assert.ok(extractQueryTerms('クンバカ').includes('クンバカ'));
  assert.ok(extractQueryTerms('クンバカとは').includes('クンバカ'));
  assert.ok(extractQueryTerms('数息観').includes('数息観'));
  assert.ok(extractQueryTerms('ブラーマリーはどんなとき').includes('ブラーマリー'));
});

test('まとまりを足しても、止め言葉は増えない', () => {
  assert.deepEqual(extractQueryTerms('瞑想だけ5分'), ['瞑想']);
  assert.deepEqual(extractQueryTerms('どんなときですか'), []);
});
