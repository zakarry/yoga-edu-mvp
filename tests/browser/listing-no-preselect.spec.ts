import { test, expect } from '@playwright/test';

// 2026-12-20: 活動地域が「北海道」、オンライン対応が「可能」で初めから入っていた。

test('先生登録の選択式の欄は、何も選ばれていない状態で始まる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=listing');
  await page.getByRole('button', { name: '先生として登録' }).click();
  const region = page.getByLabel('活動地域（必須）');
  await expect(region).toBeVisible();
  await expect(region).toHaveValue('');
  await expect(region.locator('option').first()).toHaveText('選んでください');

  await expect(page.getByLabel('オンライン対応')).toHaveValue('');
  await expect(page.getByLabel('個人活動の有無')).toHaveValue('');
});

test('活動地域を選ばずには送れない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=listing');
  await page.getByRole('button', { name: '先生として登録' }).click();
  // 2026-12-23: 入力の次に確認画面が入った。必須の欄が空ならそこにも進まない。
  await page.getByRole('button', { name: '確認する' }).click();
  await expect(page.getByTestId('listing-preview-public')).toHaveCount(0);
  await expect(page.getByText('内容を送りました')).toHaveCount(0);
  await expect(page.getByLabel('活動地域（必須）')).toBeVisible();
});
