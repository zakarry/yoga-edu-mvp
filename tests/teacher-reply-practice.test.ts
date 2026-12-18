import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickPracticeFromTeacherReply } from '../src/lib/teacherReplyPractice';
import { classifyIntent } from '../src/services/safetyAndIntent';
import { readFileSync } from 'node:fs';

// 2026-12-19: 実機の会話。先生が「完全呼吸を…繰り返しましょう」と言っているのに
// ボタンが無く、その場のテキストで即席の練習になっていた。
test('先生が実践の名前を出したら、その実践を始められる', () => {
  const r = pickPracticeFromTeacherReply('まずはゆったりとした呼吸から。完全呼吸を数回繰り返しましょう。');
  assert.equal(r?.type, 'start_breathwork');
  assert.equal(r?.targetId, 'complete-yoga-breathing');
  assert.equal(r?.label, '完全なヨガ呼吸を始める');
});

test('瞑想の名前も拾う', () => {
  const r = pickPracticeFromTeacherReply('数息観で、息を数えてみましょう。');
  assert.equal(r?.type, 'start_meditation');
  assert.equal(r?.targetId, 'susokukan-5min');
});

test('実践の名前が無ければ、何も付けない', () => {
  assert.equal(pickPracticeFromTeacherReply('今日はこのままゆっくり過ごすのもいいですよ。'), null);
  assert.equal(pickPracticeFromTeacherReply('それはよかったです。'), null);
});

test('誘っているときだけ付ける（会話エンジン側の条件）', () => {
  const src = readFileSync('src/services/conversationEngine.ts', 'utf8');
  assert.match(src, /const invites = \/ましょう\|みますか/);
  assert.match(src, /!metadata\?\.action && !trainAction && !requested && !pickedChoice && invites/);
  assert.match(src, /requested\?\.action \?\? fromReply \?\? choiceAction/, '名前で決まる実践を優先する');
});

// 2026-12-19: 「終わりました」「肩が少し楽になりました」が knowledge_question になり、
// 「※教材に該当する項目がないため…」が相槌にも付いていた。
test('過去形の報告を、検索語とみなさない', () => {
  for (const m of ['終わりました', '気持ちと方が少し楽になりました', '肩が少し楽になりました', 'やってみました']) {
    assert.notEqual(classifyIntent(m), 'knowledge_question', m);
  }
});

test('ふつうの質問は、これまでどおり教材を引く', () => {
  assert.equal(classifyIntent('クンバカとは'), 'knowledge_question');
  assert.equal(classifyIntent('ストレスケアを教えて'), 'knowledge_question');
});
