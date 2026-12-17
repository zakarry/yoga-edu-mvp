import { test, expect } from '@playwright/test';

// 2026-12-17: 記録がある人が「AI診断」を押しても、いつも白紙の設問
// （見出し「無料診断を始める」）が開いていた。2回やっても同じだった。
test('2回目に「AI診断」を開くと、白紙の設問ではなく前回の結果が出る', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await expect(page.getByTestId('diagnosis-part-1')).toBeVisible();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await expect(page.getByRole('button', { name: 'もう一度診断する' })).toBeVisible();

  // 記録ができた状態で、あらためてAI診断の入口を開く（LINEのタイルと同じ入口）。
  await page.goto('/?entry=diagnosis');
  await expect(page.getByTestId('diagnosis-part-1')).toHaveCount(0);
  // ヘッダーのログイン前ボタンとは別に、本文に設問の見出しが出ていないこと。
  await expect(page.getByRole('main').getByText('無料診断を始める')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'もう一度診断する' })).toBeVisible();
});

test('「もう一度診断する」を押したときだけ、設問が開く', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();

  await page.goto('/?entry=diagnosis');
  await page.getByRole('button', { name: 'もう一度診断する' }).click();
  await expect(page.getByTestId('diagnosis-part-1')).toBeVisible();
});

test('記録が無い人には、これまでどおり設問が開く', async ({ page }) => {
  await page.goto('/?entry=diagnosis');
  await expect(page.getByTestId('diagnosis-part-1')).toBeVisible();
  await expect(page.getByRole('button', { name: 'もう一度診断する' })).toHaveCount(0);
});
