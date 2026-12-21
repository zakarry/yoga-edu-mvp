import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const main = readFileSync(new URL('../src/main.tsx', import.meta.url), 'utf8');

/*
  2026-12-22: 公開するたびに古いJSファイルはサーバーから消える（実際に確認：
  いまの版だけが200で、以前のチャンクはすべて404）。サイトを開いたままの人は
  画面を移った瞬間に読み込みに失敗し、真っ白になっていた。公開のたびに、開いた
  ままの会員全員がこれに当たる。
*/

test('読み込みに失敗したら、読み直す', () => {
  assert.ok(main.includes("addEventListener('vite:preloadError'"), '失敗を受け止めていない');
  assert.ok(main.includes('window.location.reload()'), '読み直していない');
  assert.ok(main.includes('event.preventDefault()'), '既定の扱いを止めていない');
});

test('読み直しが繰り返しにならない', () => {
  // 新しい版でも失敗が続く場合に、読み直し続けると何も読めなくなる。
  assert.ok(main.includes('RELOAD_COOLDOWN_MS'), '間隔を置いていない');
  assert.ok(main.includes('now - lastReloadAt < RELOAD_COOLDOWN_MS) return;'), '直前の読み直しを見ていない');
  assert.ok(/RELOAD_COOLDOWN_MS = 30_000/.test(main), '間隔が短すぎる、または書かれていない');
});

test('保存が使えないブラウザでは、読み直さない', () => {
  // 間隔を見られないので、繰り返しになるより真っ白のままのほうがよい。
  const handler = main.slice(main.indexOf("addEventListener('vite:preloadError'"));
  assert.ok(handler.includes('} catch {'), '保存が使えない場合を考えていない');
  assert.ok(handler.split('catch')[1].includes('return;'), '保存が使えないときに読み直している');
});
