import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyIntent, isBeginnerStartQuestion } from '../src/services/safetyAndIntent';

// 2026-12-20: 未ログインで相談した人が、最初の返答で行き止まりになっていた。
// ①「何から始めればいいですか」が雑談と判定され、聞き返しで終わる
// ② 教材が要る質問は、ログインを促すだけで行き先のボタンが一つも無い

test('初めての人の「何から始めれば」は、雑談ではなく実践の相談として扱う', () => {
  for (const q of [
    'ヨガを初めてする人は、何から始めればいいですか？',
    '何から始めたらいいですか',
    'どこから始めればいいでしょうか',
    '最初は何をすればいいですか',
  ]) {
    assert.equal(classifyIntent(q), 'practice_request', q);
  }
});

test('説明を求める形は、これまでどおり知識質問のまま', () => {
  assert.equal(classifyIntent('ヨガとは何ですか'), 'knowledge_question');
  assert.equal(classifyIntent('クンバカについて教えて'), 'knowledge_question');
});

test('痛みの相談は、これまでどおり安全の分岐が先に効く', () => {
  assert.match(classifyIntent('腰が痛いので何から始めればいいですか'), /^safety_/);
});

const svc = readFileSync(new URL('../src/services/teacherResponseService.ts', import.meta.url), 'utf8');
// 未ログインの分岐は buildGeneralKnowledgeFallback の中にある（同じ目印が前にもあるため、関数から探す）
const fallback = svc.slice(svc.indexOf('export function buildGeneralKnowledgeFallback'));
const guestBranch = fallback.slice(fallback.indexOf('if (!context.userId) {'), fallback.indexOf('const domain = classifyBM5Domain'));
const page = readFileSync(new URL('../src/components/MyAITeacherPage.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('未ログインの返事に、行き先を二つ置く', () => {
  const guest = guestBranch;
  assert.ok(guest.length > 0, '未ログインの分岐が見つかること');
  assert.ok(guest.includes("{ type: 'open_today_plan'"), '実践への行き先');
  assert.ok(guest.includes("{ type: 'open_login'"), 'ログインへの行き先');
  assert.ok(guest.includes('actions,'), '並べて出す');
});

test('未ログインでもできることを、言葉でも伝える', () => {
  const guest = guestBranch;
  assert.ok(guest.includes('ログインしなくても'), 'できることを書く');
  // 「ログインしないと何もできない」と読める書き方に戻さない
  assert.ok(!/ログインすると、教材を使ってお答えできます。`;/.test(guest), '行き止まりの文に戻っていないこと');
});

test('ログインの行き先が、画面につながっている', () => {
  assert.ok(page.includes("if (action.type === 'open_login')"), 'AI先生の画面が受ける');
  assert.match(app, /onOpenLogin=\{\(\) => setAuthOpenSignal/, 'アプリがログインを開く');
});

// 2026-12-20（続き）: 本番で確かめたら、1問目に「どれから始めても大丈夫」と返していて、
// 「何から？」の答えになっていなかった。ボタンの上の見出しもログインに合っていなかった。

test('初めての人の質問だけを拾う', () => {
  assert.ok(isBeginnerStartQuestion('何から始めればいいですか'));
  assert.ok(isBeginnerStartQuestion('最初は何をすれば？'));
  assert.ok(!isBeginnerStartQuestion('クンバカについて教えて'));
  assert.ok(!isBeginnerStartQuestion('10分でお願いします'));
});

test('「何から」には、最初の一つを名前で答える', () => {
  const build = svc.slice(svc.indexOf('if (!minutes && !type) {'));
  const branch = build.slice(0, build.indexOf('アーサナ・呼吸法・瞑想のどれから始めても大丈夫です'));
  assert.ok(branch.includes('isBeginnerStartQuestion(userMessage)'), '初めての人の分岐が先にあること');
  assert.ok(branch.includes('微細な運動から始めて'), '最初の一つを名指しすること');
});

test('ログインが並ぶときは、ボタンの上の見出しを言い換える', () => {
  assert.ok(page.includes("list.some((a) => a.type === 'open_login') ? 'このあと、どうしますか？'"));
});
