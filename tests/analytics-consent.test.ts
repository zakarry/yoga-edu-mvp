import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/*
  2026-12-25: アクセス解析のON/OFF。

  ポリシーに「画面下部の設定から停止できる」と書いた以上、
  本当に止まること、止めても機能が落ちないことを確かめる。

  localStorage と document は node には無いので、最小限の代わりを置く。
*/

const store = new Map<string, string>();
(globalThis as Record<string, unknown>).window = {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  },
  location: { hostname: 'yogai.net' },
};
(globalThis as Record<string, unknown>).document = { cookie: '' };

const {
  DEFAULT_ENABLED,
  applyGaDisableFlag,
  isAnalyticsAllowed,
  readAnalyticsChoice,
  setAnalyticsChoice,
} = await import('../src/lib/analyticsConsent.ts');

beforeEach(() => {
  store.clear();
  for (const k of Object.keys(globalThis.window as Record<string, unknown>)) {
    if (k.startsWith('ga-disable-')) delete (globalThis.window as Record<string, unknown>)[k];
  }
});

test('未選択のときは、既定の値に従う', () => {
  assert.equal(readAnalyticsChoice(), 'unset');
  assert.equal(DEFAULT_ENABLED, false, '既定はOFF（事前同意方式）');
  assert.equal(isAnalyticsAllowed(), false);
});

test('OFFにすると、止まる', () => {
  setAnalyticsChoice('off', 'G-ABC123XYZ');
  assert.equal(readAnalyticsChoice(), 'off');
  assert.equal(isAnalyticsAllowed(), false);
});

test('ONに戻せる', () => {
  setAnalyticsChoice('off', 'G-ABC123XYZ');
  setAnalyticsChoice('on', 'G-ABC123XYZ');
  assert.equal(isAnalyticsAllowed(), true);
});

test('OFFにすると、Googleの停止スイッチが立つ', () => {
  // window['ga-disable-<測定ID>'] = true が、Googleの公式な止め方。
  setAnalyticsChoice('off', 'G-ABC123XYZ');
  assert.equal((globalThis.window as Record<string, unknown>)['ga-disable-G-ABC123XYZ'], true);
  setAnalyticsChoice('on', 'G-ABC123XYZ');
  assert.equal((globalThis.window as Record<string, unknown>)['ga-disable-G-ABC123XYZ'], false);
});

test('測定IDが無いときに停止スイッチを立てようとしても、落ちない', () => {
  applyGaDisableFlag('', false);
  assert.ok(true);
});

test('協力と拒否を、同じ手数・同じ見た目で選べる', () => {
  const bar = readFileSync(new URL('../src/components/AnalyticsConsentBar.tsx', import.meta.url), 'utf8');
  assert.match(bar, /<button type="button" onClick=\{\(\) => chooseAnalytics\('on'\)\}>協力する/);
  assert.match(bar, /<button type="button" onClick=\{\(\) => chooseAnalytics\('off'\)\}>許可しない/);
  assert.match(bar, /詳しく見る/);
});

test('OFFのときはスクリプトを読み込まない作りになっている', () => {
  const src = readFileSync(new URL('../src/lib/analytics.ts', import.meta.url), 'utf8');
  // 読み込んでから止めるのではなく、最初から読み込まない。
  assert.match(src, /if \(!isAnalyticsAllowed\(\)\) \{/);
  // 送信側も、毎回 canSend() を通す（途中でOFFにされた場合に効く）。
  assert.match(src, /function canSend\(\): boolean \{[\s\S]{0,160}isAnalyticsAllowed\(\)/);
  assert.match(src, /function sendCurrentPage[\s\S]{0,120}!canSend\(\)/);
  assert.match(src, /export function trackEvent[\s\S]{0,200}if \(!canSend\(\)/);
});

test('OFFにしたらCookieを消す処理がある', () => {
  const src = readFileSync(new URL('../src/lib/analyticsConsent.ts', import.meta.url), 'utf8');
  assert.match(src, /export function clearGaCookies/);
  assert.match(src, /_ga_/);
  assert.match(src, /expires=Thu, 01 Jan 1970/);
  assert.match(src, /if \(choice === 'off'\) clearGaCookies\(\);/);
});

test('既存の同意設定（privacy_settings）には触れていない', () => {
  const src = readFileSync(new URL('../src/lib/analyticsConsent.ts', import.meta.url), 'utf8');
  // コメントでの言及（「別物である」の説明）は残してよい。
  // 見るのは、実際に読み書きする処理が無いこと。
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.equal(/privacy_settings|allow_analytics|save_diagnosis/.test(code), false, '既存の設定を読み書きしている');
  assert.equal(/supabase/i.test(code), false);
});

test('設定はサーバーに送らず、端末に残す', () => {
  const src = readFileSync(new URL('../src/lib/analyticsConsent.ts', import.meta.url), 'utf8');
  assert.match(src, /localStorage/);
  assert.equal(/supabase|fetch\(/.test(src), false, 'サーバーへ送っている');
});
