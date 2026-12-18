import { test, expect } from '@playwright/test';

// 2026-12-18: 声・顔・呼吸がそれぞれ別の場所にあり、つながっていなかった。
test('「人前に立つ人へ」から、発声・発声練習ナビ・顔のバランスへ行ける', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=stage');
  await expect(page.getByTestId('stage-page')).toBeVisible();
  await expect(page.getByRole('heading', { name: '人前に立つ人へ' })).toBeVisible();

  const navi = page.getByRole('link', { name: '発声練習ナビを開く' });
  await expect(navi).toHaveAttribute('href', 'https://eclectic-beignet-ad0979.netlify.app/');
  await expect(navi).toHaveAttribute('target', '_blank');
  await expect(navi).toHaveAttribute('rel', /noopener/);

  const face = page.getByRole('link', { name: 'フェイスバランススタジオを開く' });
  await expect(face).toHaveAttribute('href', 'https://golden-ratio-face-ba-0nxl.bolt.host/');
  await expect(face).toHaveAttribute('target', '_blank');

  // 運営用・管理画面のURLは公開しない。
  const html = await page.content();
  expect(html).not.toContain('?staff=1');
  expect(html).not.toContain('app.netlify.com');

  await page.getByRole('button', { name: '発声ヨガを見る' }).click();
  await expect(page.getByRole('heading', { name: '歌う人（声楽家）のためのヨガ' })).toBeVisible();
});

test('ホームから「人前に立つ人へ」に入れる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // 「ほかのことをする」の一覧は、診断の記録がある人のホームに出る。
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.goto('/');
  await page.getByRole('button', { name: '人前に立つ人へ', exact: true }).click();
  await expect(page.getByTestId('stage-page')).toBeVisible();
});
