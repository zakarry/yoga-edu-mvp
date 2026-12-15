import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const panel = readFileSync(new URL('../src/components/AuthPanel.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/global.css', import.meta.url), 'utf8');

test('タブを押して切り替えると、前のエラーが消える', () => {
  // タブのボタンは switchMode を通す（setMode 直呼びだとエラーが残る）
  assert.match(panel, /onClick=\{\(\) => switchMode\('signin'\)\}>ログイン</);
  assert.match(panel, /onClick=\{\(\) => switchMode\('signup'\)\}>新規登録</);
  // switchMode は必ずエラーを消す
  const m = panel.match(/const switchMode[\s\S]{0,260}?\n  \};/);
  assert.ok(m, 'switchMode が見つからない');
  assert.ok(m[0].includes('setError(null)'), 'switchMode がエラーを消していない');
});

test('登録成功の案内は、タブ切替の処理で消さない', () => {
  // 成功時は setMode を直接呼ぶ（switchMode だと案内文が消える）
  const i = panel.indexOf('ご登録を受け付けました');
  assert.ok(i > 0);
  const after = panel.slice(i, i + 200);
  assert.ok(after.includes("setMode('signin')"), '成功後は setMode を直接呼ぶこと');
  assert.ok(!after.includes("switchMode('signin')"), '成功後に switchMode を使うと案内文が消える');
});

test('同意欄のチェックボックスが行幅いっぱいに広がらない', () => {
  // 原因: .auth-form input { width: 100% } がチェックボックスにも当たり、
  // 18pxのはずが行幅（約308px）まで広がって、隣の文言を縦一列に押し出していた。
  const m = css.match(/\.auth-form input[^{]*\{[^}]*width:\s*100%[^}]*\}/);
  assert.ok(m, '.auth-form の input に width:100% の規則が見つからない');
  assert.ok(
    /:not\(\[type="checkbox"\]\)/.test(m[0]),
    'チェックボックスを除外していない（同意欄が縦一列に崩れる）',
  );
  // 文言側はflexの子として伸びること
  const t = css.match(/\.auth-consent-text \{[^}]*\}/);
  assert.ok(t, '.auth-consent-text が見つからない');
  assert.ok(/flex:\s*1/.test(t[0]), 'flex: 1 がない');
  assert.ok(/min-width:\s*0/.test(t[0]), 'min-width: 0 がない');
});
