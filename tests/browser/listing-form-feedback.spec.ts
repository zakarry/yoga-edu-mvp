import { test, expect } from '@playwright/test';

// 2026-12-20: 保存できていないのにフォームが「内容を送りました」と出していた。
// 実際、メール欄が空のまま送られて保存は止まり、DBには1件も入っていなかった。

test('メールが空のままでは送れない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=listing');
  await page.getByRole('button', { name: '先生として登録' }).click();
  await page.getByRole('button', { name: 'この内容で公開する' }).click();
  // 送信が止まり、フォームのまま。「送りました」は出さない
  await expect(page.getByText('内容を送りました')).toHaveCount(0);
  await expect(page.getByLabel('メール（必須・運営のみ／公開されません）')).toBeVisible();
});
