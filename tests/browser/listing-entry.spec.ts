import { test, expect } from '@playwright/test';

// 2026-12-20: 掲載の入口が「準備中です」の枠の中にしか無く、掲載が1件公開されたら
// 枠ごと消えていた。載せたい先生が入口を見失う。

test('掲載があっても、探すページから掲載を登録できる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/search');
  // 見本データがある状態（掲載が1件以上）で開く
  await expect(page.getByTestId('search-listing-entry')).toBeVisible();
  await page.getByTestId('search-listing-entry').getByRole('button', { name: '掲載を登録する' }).click();
  await expect(page.getByRole('button', { name: '先生として登録' })).toBeVisible();
});
