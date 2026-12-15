import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const auth = readFileSync(new URL('../src/lib/auth.ts', import.meta.url), 'utf8');
const panel = readFileSync(new URL('../src/components/AuthPanel.tsx', import.meta.url), 'utf8');

test('登録に失敗したら、成功と表示しない', () => {
  // 2026-12-15まで、すべての失敗が「ご登録を受け付けました」と表示されていた。
  const i = panel.indexOf("if (mode === 'signup')");
  assert.ok(i > 0);
  const block = panel.slice(i, panel.indexOf('ご登録を受け付けました', i));
  assert.ok(/if \(err\) \{[\s\S]*setError\(err\)[\s\S]*return;/.test(block),
    '登録の失敗時に、その理由を表示して処理を止めていない');
});

test('弱い・流出したパスワードは、その理由を本人に伝える', () => {
  assert.ok(auth.includes('weak_password'), 'weak_password を扱っていない');
  const m = auth.match(/weak_password:\s*\n?\s*'([^']+)'/);
  assert.ok(m, 'weak_password の文言がない');
  assert.ok(m[1].includes('パスワード'), '何が悪いのか分かる文言になっていない');
});

test('登録済みのアドレスかどうかは漏らさない', () => {
  // ここを漏らすと、誰が会員かを入力欄から一件ずつ調べられる。
  assert.ok(auth.includes('user_already_exists') && auth.includes('email_exists'),
    '既存アドレスの符号を扱っていない');
  const i = auth.indexOf('EXISTING_ACCOUNT_CODES.has(code)');
  assert.ok(i > 0, '既存アドレスを成功と同じ扱いにしていない');
  assert.ok(auth.slice(i, i + 60).includes('return { error: null }'),
    '既存アドレスでエラーを返している（会員かどうかが漏れる）');
  // 文言の一覧に、既存アドレス向けの文言を足してはいけない
  const table = auth.match(/SIGNUP_ERROR_MESSAGES[\s\S]*?\n\};/);
  assert.ok(table);
  assert.ok(!/user_already_exists|email_exists/.test(table[0]),
    '既存アドレスの文言を作ってしまっている');
});

test('理由が分からないときも、成功とは言わない', () => {
  const tail = auth.slice(auth.indexOf('const known = SIGNUP_ERROR_MESSAGES[code]'));
  assert.ok(tail.includes('登録を完了できませんでした'), '不明な失敗の文言がない');
  assert.ok(!tail.slice(0, 400).includes('受け付けました'), '不明な失敗を成功として扱っている');
});
