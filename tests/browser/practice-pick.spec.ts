import { test, expect, type Page } from '@playwright/test';

async function homeAsReturner(page: Page) {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
}

test('ホーム「アーサナだけ」：一覧から選ぶと、そのアーサナが録音の案内で始まる', async ({ page }) => {
  await homeAsReturner(page);
  await page.getByRole('button', { name: 'アーサナだけ' }).click();
  const list = page.getByTestId('practice-pick-asana');
  await expect(list.locator('.practice-pick-card')).toHaveCount(17);
  await list.getByRole('button', { name: /木のポーズ/ }).click();
  await expect(page.getByTestId('single-asana')).toBeVisible();
  await expect(page.locator('.today-practice-subtitle')).not.toHaveText('', { timeout: 10_000 });
  await page.getByRole('button', { name: '選び直す' }).click();
  await expect(page.getByTestId('practice-pick-asana')).toBeVisible();
});

test('ホーム「呼吸だけ」「瞑想だけ」：呼吸法は一覧から選べ、瞑想は瞑想の一覧が開く', async ({ page }) => {
  await homeAsReturner(page);
  await page.getByRole('button', { name: '呼吸だけ' }).click();
  const list = page.getByTestId('practice-pick-breath');
  await expect(list.getByRole('button', { name: /腹式呼吸/ })).toBeVisible();
  await expect(list.getByRole('button', { name: /テスト/ })).toHaveCount(0);
  await list.getByRole('button', { name: /腹式呼吸/ }).click();
  await expect(page.getByText('呼吸の動きを見る')).toBeVisible();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  await page.getByRole('button', { name: '瞑想だけ' }).click();
  await expect(page.getByText('瞑想ガイド')).toBeVisible();
  await expect(page.locator('.meditation-select-card').first()).toBeVisible();
});
