import { test, expect } from '@playwright/test';

// 2026-12-20: 保存できていないのにフォームが「内容を送りました」と出していた。
// 実際、メール欄が空のまま送られて保存は止まり、DBには1件も入っていなかった。

test('メールが空のままでは送れない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=listing');
  await page.getByRole('button', { name: '先生として登録' }).click();
  // 2026-12-23: 入力の次に確認画面が入ったのでボタンの文言が変わった。
  //   必須の欄が空ならブラウザが止めるので、確認画面にも進まない。
  await page.getByRole('button', { name: '確認する' }).click();
  await expect(page.getByTestId('listing-preview-public')).toHaveCount(0);
  await expect(page.getByText('内容を送りました')).toHaveCount(0);
  await expect(page.getByLabel('メール（必須）')).toBeVisible();
});
