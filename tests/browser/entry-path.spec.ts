import { test, expect } from '@playwright/test';

// 2026-12-18: 検索とSNSに画面ごとのHTMLを配るようにしたので、
// そのURL（/mudra など）から来た人がその画面に入れることを見張る。
test('/mudra を開くと、ムドラの画面に入る', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/mudra');
  await expect(page).toHaveTitle(/ムドラ22種/);
  await expect(page.getByTestId('mudra-page')).toBeVisible();
});

test('これまでの ?entry= も動く（LINEのメニューが使っている）', async ({ page }) => {
  await page.goto('/?entry=mudra');
  await expect(page.getByTestId('mudra-page')).toBeVisible();
});

// 知らないパスの扱いは配信側で決まる（本番は404）。vite preview は
// index.html を返すため、ここでは確認しない。
