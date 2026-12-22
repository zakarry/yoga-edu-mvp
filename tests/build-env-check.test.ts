/**
 * 2026-12-23: 配信側のビルド変数の打ち間違いを、ビルドの最初で止める。
 *
 * Cloudflare の VITE_SUPABASE_URL が1文字足りず、存在しないホストを呼んでいた。
 * プレビューは通信が17本失敗していたが、画面は「準備中です」と出るだけだった。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const run = (env: Record<string, string | undefined>) => {
  try {
    const out = execFileSync('npx', ['tsx', 'scripts/check-build-env.ts'], {
      encoding: 'utf8',
      env: { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '', ...env },
    });
    return { ok: true, out };
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string };
    return { ok: false, out: (err.stdout ?? '') + (err.stderr ?? '') };
  }
};

const GOOD_URL = 'https://abcdefghijklmnopqrst.supabase.co';
const GOOD_KEY = 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.abcdefghij';

test('1文字足りない接続先は、ビルドを止める', () => {
  const r = run({ VITE_SUPABASE_URL: 'https://abcdefghijklmnopqrs.supabase.co', VITE_SUPABASE_ANON_KEY: GOOD_KEY });
  assert.equal(r.ok, false, '止まらなかった');
  assert.match(r.out, /19文字です/);
});

test('正しい形なら通す', () => {
  const r = run({ VITE_SUPABASE_URL: GOOD_URL, VITE_SUPABASE_ANON_KEY: GOOD_KEY });
  assert.equal(r.ok, true, r.out);
});

test('設定が無いとき（手元のビルド）は通す', () => {
  const r = run({});
  assert.equal(r.ok, true, r.out);
  assert.match(r.out, /設定なし/);
});

test('片方だけ入っているときは止める', () => {
  assert.equal(run({ VITE_SUPABASE_URL: GOOD_URL }).ok, false);
  assert.equal(run({ VITE_SUPABASE_ANON_KEY: GOOD_KEY }).ok, false);
});

test('ビルドの最初に走る', () => {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  assert.match(pkg.scripts.build, /^npx tsx scripts\/check-build-env\.ts &&/);
});

test('Netlify の設定は、SPA用の書き換えを入れない', () => {
  const toml = readFileSync('netlify.toml', 'utf8');
  assert.match(toml, /command = "npm run build"/);
  assert.match(toml, /publish = "dist"/);
  // 全部 index.html に飛ばすと、打ち間違えたURLまで200で返る。
  assert.ok(!/\[\[redirects\]\]/.test(toml), 'SPA用の書き換えが入っている');
  assert.ok(!/status = 200/.test(toml));
});
