import { test, expect } from '@playwright/test';

// 2026-12-20: 今日の実践の3番目の呼吸を選べるようにした。
// 診断で呼吸をすすめたのに、実践はいつも完全呼吸で固定だった。

test('診断で呼吸をすすめられた人は、今日の実践の呼吸を選べる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: 'リラックス', exact: true }).click();
  await page.getByRole('button', { name: '呼吸法重視', exact: true }).click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await expect(page.getByTestId('result-next-step')).toBeVisible();

  // ホームに戻ると、すすめた呼吸が実践の中で選べることが書いてある
  await page.goto('/');
  const why = page.getByTestId('top-today-recommendation');
  await expect(why).toBeVisible();
  await expect(why).toContainText('呼吸をこちらに替えられます');

  // 今日の実践の開始画面に選択肢が出る
  await page.getByRole('button', { name: '今日の実践を始める' }).first().click();
  const choice = page.getByTestId('today-breath-choice');
  await expect(choice).toBeVisible();

  // 既定は完全呼吸のまま。3番目に完全呼吸が並んでいる
  const third = page.locator('.today-practice-list li').nth(2);
  await expect(third).toContainText('完全呼吸');

  // もう一方を押すと、3番目だけが入れ替わる（クンバカと瞑想はそのまま）
  const other = choice.locator('.select-chip').nth(1);
  const otherName = ((await other.textContent()) ?? '').trim();
  await other.click();
  await expect(third).toContainText(otherName);
  await expect(page.locator('.today-practice-list li').nth(3)).toContainText('クンバカ');
  await expect(page.locator('.today-practice-list li').nth(4)).toContainText('瞑想');
  await expect(page.locator('.today-practice-list li')).toHaveCount(5);

  // 押し直せば完全呼吸に戻せる
  await choice.locator('.select-chip').nth(0).click();
  await expect(third).toContainText('完全呼吸');
});

test('診断がまだの人には選択肢を出さない（これまでどおり完全呼吸）', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/today');
  await expect(page.getByTestId('today-practice-intro')).toBeVisible();
  await expect(page.getByTestId('today-breath-choice')).toHaveCount(0);
  await expect(page.locator('.today-practice-list li').nth(2)).toContainText('完全呼吸');
});
