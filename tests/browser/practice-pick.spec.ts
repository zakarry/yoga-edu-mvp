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

test('実践が記録され、終わったあとの答えが次のホームのおすすめに生きる', async ({ page }) => {
  test.setTimeout(300_000);
  await homeAsReturner(page);
  const before = await page.locator('.top-today-title').innerText();
  expect(before).not.toContain('山のポーズ');
  await expect(page.getByTestId('top-today-why')).toHaveCount(0);
  await page.getByRole('button', { name: 'アーサナだけ' }).click();
  await page.getByTestId('practice-pick-asana').getByRole('button', { name: /山のポーズ/ }).click();
  // 最後まで行う（1分）
  await expect(page.getByTestId('single-asana-done')).toBeVisible({ timeout: 240_000 });
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('yoga-ai-practice-local-v1') ?? '[]'));
  expect(logs[0]).toMatchObject({ practice_type: 'asana', practice_name: '山のポーズ', duration_min: 1 });
  // 答えなくても終われる。答えると次のおすすめが変わる
  await expect(page.getByTestId('asana-question')).toContainText('答えなくても大丈夫です');
  await page.getByRole('button', { name: 'またやりたい' }).click();
  await expect(page.getByTestId('asana-question')).toContainText('次のおすすめに、このアーサナを出します');
  await page.getByRole('button', { name: 'ホームに戻る' }).click();
  await expect(page.locator('.top-today-title')).toContainText('山のポーズ');
  await expect(page.getByTestId('top-today-why')).toContainText('またやりたい');
  // 今日の実践もそのアーサナで組まれる。とばしたステップは記録しない
  await page.getByRole('button', { name: '今日の実践を始める' }).click();
  await expect(page.getByTestId('today-practice-intro')).toContainText('山のポーズ');
  await page.getByTestId('today-practice-intro').getByRole('button', { name: '始める', exact: true }).click();
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'とばす' }).click();
  await expect(page.getByTestId('today-practice-done')).toBeVisible();
  await expect(page.getByTestId('asana-question')).toHaveCount(0);
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('yoga-ai-practice-local-v1') ?? '[]').length);
  expect(after).toBe(1);
});
