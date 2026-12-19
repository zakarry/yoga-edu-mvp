import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyIntent } from '../src/services/safetyAndIntent';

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
