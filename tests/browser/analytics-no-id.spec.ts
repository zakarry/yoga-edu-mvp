import { test, expect } from '@playwright/test';

/*
  2026-12-25: 測定IDが無いときに、外部へ1バイトも送らないことを実測する。

  コードの中に googletagmanager.com という文字列は残る（URLを組み立てる行があるため）。
  残っていても、その行が実行されなければ通信は起きない。
  文字列の有無ではなく、実際の通信で確かめる。

  GitHubのCIには測定IDを置かないので、この試験は常に「無し」の状態で走る。
*/

const 外部の計測先 = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com|doubleclick\.net/;

test('測定IDが無ければ、計測先へ一切通信しない', async ({ page }) => {
  const 送られた先: string[] = [];
  page.on('request', (r) => {
    if (外部の計測先.test(r.url())) 送られた先.push(r.url());
  });

  // 入口をいくつか回り、画面の切り替えも起こす。
  await page.goto('/');
  await page.waitForTimeout(1500);
  await page.goto('/diagnosis');
  await page.waitForTimeout(1500);
  await page.goto('/search');
  await page.waitForTimeout(1500);

  expect(送られた先, '測定IDが無いのに外部の計測先へ通信している').toEqual([]);
});

test('測定IDが無ければ、gtag も dataLayer も作らない', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1500);
  const 状態 = await page.evaluate(() => ({
    gtag: typeof (window as unknown as { gtag?: unknown }).gtag,
    dataLayer: Array.isArray((window as unknown as { dataLayer?: unknown }).dataLayer),
    scriptタグ: [...document.querySelectorAll('script[src]')]
      .map((s) => (s as HTMLScriptElement).src)
      .filter((u) => /googletagmanager|google-analytics/.test(u)),
  }));
  expect(状態.gtag).toBe('undefined');
  expect(状態.dataLayer).toBe(false);
  expect(状態.scriptタグ).toEqual([]);
});
