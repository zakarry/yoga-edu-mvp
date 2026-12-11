import { test, expect } from '@playwright/test';

test('診断は①のあとに②があり、チェックした「したいこと」の質問だけが出て、選んだことが記録に残る', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await expect(page.getByTestId('diagnosis-part-1')).toBeVisible();
  await expect(page.getByTestId('diagnosis-part-2')).toBeVisible();
  await expect(page.getByTestId('intent-teacher-questions')).toHaveCount(0);
  await expect(page.getByText('通いたいエリア')).toHaveCount(0);

  await page.locator('[data-intent="teacher"]').click();
  await expect(page.getByTestId('intent-teacher-questions')).toBeVisible();
  await expect(page.getByText('通いたいエリア')).toBeVisible();
  await page.locator('[data-intent="learn"]').click();
  await expect(page.getByTestId('intent-learn-questions')).toBeVisible();
  await page.locator('[data-intent="teacher"]').click();
  await expect(page.getByTestId('intent-teacher-questions')).toHaveCount(0);

  await page.getByRole('button', { name: '診断結果を見る' }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('yoga-japan-diagnosis-history-v1') || '[]')[0]?.input?.intents);
  expect(saved).toEqual(['learn']);
});
