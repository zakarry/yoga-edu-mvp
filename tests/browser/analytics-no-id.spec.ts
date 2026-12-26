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
  // 測定IDが無い間は、協力をたずねる案内も出さない。
  await expect(page.getByTestId('analytics-consent-bar')).toHaveCount(0);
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

test('未ログインでも、フッターからアクセス解析をOFFにできる', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1200);

  // ログインしていない状態で開けること
  const 開くボタン = page.getByRole('button', { name: 'アクセス解析の設定' });
  await 開くボタン.scrollIntoViewIfNeeded();
  await expect(開くボタン, 'フッターに設定の入口が無い').toBeVisible();
  await 開くボタン.click();

  const panel = page.getByTestId('analytics-settings');
  await expect(panel).toBeVisible();

  // 「機能は使える」と明記していること（ポリシーの約束）
  await expect(panel).toContainText('すべての機能');

  // 既定はOFF。ONにもOFFにもでき、選択がブラウザに残ること。
  const toggle = page.getByTestId('analytics-settings-toggle');
  await expect(toggle).not.toBeChecked();
  await toggle.check();
  await toggle.uncheck();
  await expect(panel).toContainText('設定を保存しました');
  const 保存値 = await page.evaluate(() => window.localStorage.getItem('yogai.analytics.choice'));
  expect(保存値).toBe('off');

  // 読み込み直しても OFF のままであること
  await page.reload();
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'アクセス解析の設定' }).click();
  await expect(page.getByTestId('analytics-settings-toggle')).not.toBeChecked();
});

test('OFFにしても、サイトの機能は使えたまま', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'アクセス解析の設定' }).click();
  await page.getByTestId('analytics-settings-toggle').check();
  await page.getByTestId('analytics-settings-toggle').uncheck();

  // 診断と検索が、これまでどおり開けること
  await page.goto('/diagnosis');
  await page.waitForTimeout(1500);
  await expect(page.locator('h1')).toBeVisible();
  await page.goto('/search');
  await page.waitForTimeout(1500);
  // 掲載の件数は接続先の設定しだいなので、画面が開くことだけを見る。
  await expect(page.locator('h1')).toContainText('探す');
});
