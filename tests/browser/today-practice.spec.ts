import { test, expect } from '@playwright/test';

test('ホームの「今日の実践を始める」で、5つの順番が出て、始めると微細な運動から流れる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  await page.getByRole('button', { name: '今日の実践を始める' }).click();
  await expect(page.locator('.today-practice-label')).toHaveCount(5);
  await expect(page.locator('.today-practice-label').first()).toContainText('微細な運動');
  await expect(page.locator('.today-practice-label').last()).toContainText('数息観');
  await page.getByRole('button', { name: '始める' }).click();
  await expect(page.getByTestId('today-step-sukshma')).toBeVisible();
  await expect(page.locator('.today-practice-subtitle')).toContainText('微細な運動', { timeout: 10_000 });
  await page.getByRole('button', { name: 'やめる' }).click();
  await expect(page.getByTestId('top-today-card')).toBeVisible();
});
