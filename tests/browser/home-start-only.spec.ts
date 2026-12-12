import { test, expect } from '@playwright/test';

test('ホームは「今日、何をする？」だけ：初めての人は診断、診断済みの人は「あなたの今日」から', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: '無料AI診断を始める' })).toHaveCount(1);
  for (const gone of ['近くのヨガを、地図から探す。', 'ヨガを教えている方へ', '今日のルーティーン', 'Yoga AIでできること']) {
    await expect(page.locator('.top-renewal').getByText(gone)).toHaveCount(0);
  }
  await expect(page.locator('.menu-toggle')).toBeHidden();

  await page.getByRole('button', { name: '無料AI診断を始める' }).click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  await expect(page.getByTestId('top-today-card')).toBeVisible();
  await expect(page.getByRole('button', { name: '今日の実践を始める' })).toBeVisible();
  await expect(page.locator('.top-other-grid button')).toHaveCount(4);
  await expect(page.getByRole('button', { name: '無料AI診断を始める' })).toHaveCount(0);

  await page.locator('.mobile-bottom-nav button', { hasText: 'メニュー' }).click();
  for (const item of ['ログイン / 無料会員登録', '学び・検定・図鑑', '先生AI診断', '先生・スクール・イベントを掲載する']) {
    await expect(page.locator('.mobile-menu-list').getByRole('button', { name: item })).toBeVisible();
  }
});
