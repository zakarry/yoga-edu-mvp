import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickPracticeFromTeacherReply, pickPracticesFromTeacherReply } from '../src/lib/teacherReplyPractice';
import { classifyIntent } from '../src/services/safetyAndIntent';
import { readFileSync } from 'node:fs';

// 2026-12-19: 実機の会話。先生が「完全呼吸を…繰り返しましょう」と言っているのに
// ボタンが無く、その場のテキストで即席の練習になっていた。
test('先生が実践の名前を出したら、その実践を始められる', () => {
  const r = pickPracticeFromTeacherReply('まずはゆったりとした呼吸から。完全呼吸を数回繰り返しましょう。');
  assert.equal(r?.type, 'start_breathwork');
  assert.equal(r?.targetId, 'complete-yoga-breathing');
  assert.equal(r?.label, '完全なヨガ呼吸を始める（3分）');
});

test('瞑想の名前も拾う', () => {
  const r = pickPracticeFromTeacherReply('数息観で、息を数えてみましょう。');
  assert.equal(r?.type, 'start_meditation');
  assert.equal(r?.targetId, 'susokukan-5min');
});

test('呼吸にも瞑想にも触れていなければ、何も付けない', () => {
  assert.equal(pickPracticeFromTeacherReply('今日はこのままゆっくり過ごすのもいいですよ。'), null);
  assert.equal(pickPracticeFromTeacherReply('それはよかったです。'), null);
});

// 2026-12-19: 公開後に実機で試したら、先生は名前を言わずに誘っていた。
// 「軽い実践ですね。では、まずは座ったままできる簡単な呼吸から始めましょう。」
test('名前が無くても、呼吸なら既定の実践を出す', () => {
  const list = pickPracticesFromTeacherReply(
    '軽い実践ですね。では、まずは座ったままできる簡単な呼吸から始めましょう。ゆっくり鼻から息を吸って、少し長めに吐き出します。',
  );
  assert.equal(list.length, 1);
  assert.equal(list[0].targetId, 'complete-yoga-breathing');
});

test('名前が無くても、瞑想なら数息観を出す', () => {
  const list = pickPracticesFromTeacherReply('短い瞑想をしてみませんか。');
  assert.equal(list.length, 1);
  assert.equal(list[0].targetId, 'susokukan-5min');
  assert.equal(list[0].label, '数息観を始める（5分）');
});

// 2026-12-19: 「短い呼吸法や瞑想もご案内できます。どんな感じがいいですか？」
// 両方挙げているときは、両方並べて選んでもらう。
test('呼吸と瞑想の両方に触れていたら、両方並べる', () => {
  const list = pickPracticesFromTeacherReply('もしよければ、短い呼吸法や瞑想もご案内できます。どんな感じがいいですか？');
  assert.deepEqual(list.map((a) => a.targetId), ['complete-yoga-breathing', 'susokukan-5min']);
});

test('名前が出ていれば、既定より名前を優先する', () => {
  const list = pickPracticesFromTeacherReply('Box Breathingを4ラウンド、そのあと数息観をやってみませんか。');
  assert.deepEqual(list.map((a) => a.targetId), ['box-breathing', 'susokukan-5min']);
});

// 2026-12-19: 実機。先生は木のポーズを勧めているのに、ボタンは完全なヨガ呼吸だった。
// 「呼吸をゆっくり続けながら、できる範囲でやってみましょうか？」の一語を拾っていた。
test('アーサナを勧めたら、そのポーズのボタンを出す', () => {
  const list = pickPracticesFromTeacherReply(
    'もし体を動かしたい気分なら、安定感と集中力を高める「木のポーズ（ヴルクシャーサナ）」がおすすめです。'
    + '立って、片脚を反対の腿の内側に置きます。呼吸をゆっくり続けながら、できる範囲でやってみましょうか？',
  );
  assert.deepEqual(list.map((a) => a.type), ['start_pose']);
  assert.equal(list[0].targetId, 'vrksasana');
  assert.ok(!list.some((a) => a.targetId === 'complete-yoga-breathing'), '話に合わない呼吸のボタンが出ている');
});

test('名前が一つでも出ていたら、既定は足さない', () => {
  const list = pickPracticesFromTeacherReply('数息観をしてみませんか。呼吸を数えていきましょう。');
  assert.deepEqual(list.map((a) => a.targetId), ['susokukan-5min']);
});

test('名前で出たものは、アーサナ→呼吸→瞑想の順に並べる', () => {
  const list = pickPracticesFromTeacherReply('チャイルドポーズのあと、Box Breathingをしてみませんか。');
  assert.deepEqual(list.map((a) => a.type), ['start_pose', 'start_breathwork']);
});

test('会話のまま進める行き先を、実践のボタンの隣に置く', () => {
  const src = readFileSync('src/services/conversationEngine.ts', 'utf8');
  assert.match(src, /actions: fromReply\.length > 0/);
  assert.match(src, /type: 'continue_in_chat' as const, label: 'このまま会話で進める'/);
  const page = readFileSync('src/components/MyAITeacherPage.tsx', 'utf8');
  assert.match(page, /action\.type === 'continue_in_chat'/, '押したときの行き先がない');
});

test('先生に実践の名前を言わせる指示が、Edge Functionに入っている', () => {
  const fn = readFileSync('supabase/functions/ai-teacher-explanation/index.ts', 'utf8');
  assert.match(fn, /アプリにある実践の名前をそのまま書いて/);
  assert.match(fn, /口から吐く案内はしません/);
  for (const name of ['完全なヨガ呼吸', 'Box Breathing', 'クンバカ入門', '数息観', 'マインドフルネス瞑想']) {
    assert.ok(fn.includes(name), name);
  }
});

test('誘っているときだけ付ける（会話エンジン側の条件）', () => {
  const src = readFileSync('src/services/conversationEngine.ts', 'utf8');
  assert.match(src, /const invites = \/ましょう\|みますか/);
  assert.match(src, /!metadata\?\.action && !trainAction && !requested && !pickedChoice && invites/);
  assert.match(src, /requested\?\.action \?\? fromReply\[0\] \?\? choiceAction/, '名前で決まる実践を優先する');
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
