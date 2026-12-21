import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const auth = readFileSync(new URL('../src/lib/auth.ts', import.meta.url), 'utf8');
const panel = readFileSync(new URL('../src/components/AuthPanel.tsx', import.meta.url), 'utf8');

test('再設定の申込は、そのアドレスが会員かどうかを漏らさない', () => {
  const i = auth.indexOf('const requestPasswordReset');
  assert.ok(i > 0, 'requestPasswordReset がない');
  const fn = auth.slice(i, auth.indexOf('\n};', i));
  // 宛先が無い等は成功と同じ扱いで終わること
  assert.ok(/return \{ error: null \};\s*$/.test(fn.trim()),
    '最後が「成功と同じ扱い」で終わっていない（会員かどうかが漏れる）');
  assert.ok(!/登録されていません|見つかりません|存在しません/.test(fn),
    'アドレスの有無を示す文言がある');
});

test('送信の回数制限だけは本人に伝える', () => {
  // 黙っているとメールが来ない理由が分からない。会員かどうかとは無関係なので伝えてよい。
  const i = auth.indexOf('const requestPasswordReset');
  const fn = auth.slice(i, auth.indexOf('\n};', i));
  assert.ok(fn.includes('over_email_send_rate_limit'), '回数制限を扱っていない');
  assert.ok(fn.includes('しばらく時間をおいて'), '回数制限の文言がない');
});

test('新しいパスワードが弱い・流出済みなら、その理由を伝える', () => {
  const i = auth.indexOf('const setNewPassword');
  assert.ok(i > 0, 'setNewPassword がない');
  const fn = auth.slice(i, auth.indexOf('\n};', i));
  assert.ok(fn.includes('weak_password'), 'weak_password を扱っていない');
  /*
    2026-12-22: 固定文をやめ、Supabaseが返す理由（長さ・文字種・流出）に
    置き換えるようにした。ここは共通の組み立てに渡していることを見る。
  */
  assert.ok(fn.includes('weakPasswordMessage(error)'), '理由を組み立てる処理に渡していない');
  const builder = auth.slice(auth.indexOf('const weakPasswordMessage'), auth.indexOf('const signUp'));
  for (const word of ['文字数が足りません', '足りない種類', '流出したパスワード']) {
    assert.ok(builder.includes(word), `理由「${word}」が無い`);
  }
  // 期限切れのリンクで無言にならないこと
  assert.ok(fn.includes('期限'), 'リンクの期限切れを説明していない');
});

test('案内メールから戻ったら、新しいパスワードを決める画面を出す', () => {
  assert.ok(panel.includes("getLastAuthEvent() !== 'PASSWORD_RECOVERY'"),
    'PASSWORD_RECOVERY を見ていない');
  const i = panel.indexOf("PASSWORD_RECOVERY");
  const blk = panel.slice(i, i + 300);
  assert.ok(blk.includes("setMode('newPassword')"), '新しいパスワードの画面に切り替えていない');
  assert.ok(blk.includes('setOpen(true)'), '画面を開いていない');
});

test('ログイン画面から再設定にたどり着ける', () => {
  assert.ok(panel.includes('パスワードをお忘れですか？'), '入口のリンクがない');
  const i = panel.indexOf('パスワードをお忘れですか？');
  assert.ok(panel.slice(i - 220, i).includes("switchMode('reset')"), 'リンクが再設定に進まない');
});

/*
  2026-12-22: オーナー自身が登録で2回続けて弾かれた。画面は毎回同じ固定文しか
  出さず、何を直せばよいか分からなかった。条件は、弾かれる前に出す。
*/
test('登録画面は、パスワードの条件を先に出す', () => {
  const i = panel.indexOf('auth-password-hint');
  assert.ok(i > 0, 'パスワードの条件が出ていない');
  const hint = panel.slice(i, i + 400);
  assert.ok(hint.includes('8文字以上'), '文字数の条件が無い');
  assert.ok(hint.includes('記号'), '文字種の条件が無い');
  assert.ok(hint.includes('流出'), '流出リストのことが書かれていない');
  // 登録のときだけ出す。ログインの邪魔はしない。
  assert.ok(panel.slice(0, i).lastIndexOf("mode === 'signup'") > panel.slice(0, i).lastIndexOf("mode === 'signin'"),
    '登録のときだけ出す形になっていない');
});

test('登録でも、弱いと言われた理由をそのまま伝える', () => {
  const i = auth.indexOf('const signUp');
  const fn = auth.slice(i, auth.indexOf('\n};', i));
  assert.ok(fn.includes("code === 'weak_password'"), 'weak_password を分けていない');
  assert.ok(fn.includes('weakPasswordMessage(error)'), '理由を組み立てる処理に渡していない');
});
