/**
 * 2026-12-23（第5段階）: 本体のJSが1つで657KB（圧縮後206KB）あり、
 * 最初の表示が重かった。外部ライブラリを別のファイルに分ける。
 * 中身は同じで、置き場所を分けるだけ。版が変わらない限り使い回される。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

test('外部ライブラリは、本体とは別のファイルに分ける', () => {
  const cfg = readFileSync('vite.config.ts', 'utf8');
  assert.match(cfg, /manualChunks/);
  for (const k of ['react', 'supabase', 'liff']) {
    assert.match(cfg, new RegExp(`${k}: \\[`), `${k} が分かれていない`);
  }
});

test('本体のJSは 400KB より小さい', (t) => {
  // 分ける前は vite の表示で 657KB（実ファイル約690KB）、分けたあとは約369KB。
  // 増えたら気づけるように、余裕を持たせて 400KB で止める。
  //
  // 2026-12-23: CIの契約テストはビルドせずに走るので、dist が無いことがある。
  //   その場合は確かめようがないので飛ばす（ビルドした環境でだけ効く）。
  if (!existsSync('dist/assets')) {
    t.skip('dist が無いので確認できない（先に npm run build）');
    return;
  }
  const files = readdirSync('dist/assets');
  const main = files.filter((f) => /^index-.*\.js$/.test(f));
  assert.ok(main.length > 0, 'index-*.js が見つからない');
  const biggest = Math.max(...main.map((f) => readFileSync(`dist/assets/${f}`).length));
  assert.ok(biggest < 400 * 1024, `本体が ${Math.round(biggest / 1024)}KB ある`);
});
