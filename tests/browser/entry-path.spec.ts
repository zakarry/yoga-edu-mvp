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

// 2026-12-19: アドレスバーが /mudra/?entry=mudra になっていた。
// この形のURLを共有すると、配られるHTMLはホームのものになる。
test('画面を移ると、アドレスバーがパス型になる', async ({ page }) => {
  await page.goto('/?entry=mudra');
  await expect(page.getByTestId('mudra-page')).toBeVisible();
  await expect(page).toHaveURL(/\/mudra$/);
  expect(page.url()).not.toContain('entry=');
});

test('HTMLを書き出していない画面は ?entry= のままにする（再読み込みで404にしない）', async ({ page }) => {
  await page.goto('/?entry=karte');
  await page.waitForTimeout(1500);
  expect(page.url()).toContain('entry=karte');
  expect(new URL(page.url()).pathname).toBe('/');
});
