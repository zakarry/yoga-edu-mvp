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

test('今日の実践：「とばす」で次へ進め、数息観は「始める」で準備した音声プレーヤーで流れる', async ({ page }) => {
  // スマホは、タップから始めた音声プレーヤーでないと再生させない。数息観の説明が「始める」で用意した同じプレーヤーで流れることを確かめる。
  await page.addInitScript(() => {
    const Orig = window.Audio;
    (window as unknown as { __susoku: string[] }).__susoku = [];
    window.Audio = function (src?: string) {
      if (src && src.includes('susokukan-intro')) (window as unknown as { __susoku: string[] }).__susoku.push('new');
      return new Orig(src);
    } as unknown as typeof Audio;
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  await page.getByRole('button', { name: '今日の実践を始める' }).click();
  await page.getByTestId('today-practice-intro').getByRole('button', { name: '始める', exact: true }).click();
  const susokuCount = () => page.evaluate(() => (window as unknown as { __susoku: string[] }).__susoku.length);
  expect(await susokuCount()).toBe(1);
  for (const label of ['微細な運動', 'アーサナ', '完全呼吸', 'クンバカ']) {
    await expect(page.locator('.today-practice-head strong')).toContainText(label);
    await page.getByRole('button', { name: 'とばす' }).click();
  }
  await expect(page.locator('.today-practice-head strong')).toContainText('数息観');
  await expect(page.getByTestId('today-step-susokukan-5min')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.today-practice-subtitle')).not.toContainText('音声を再生できませんでした');
  expect(await susokuCount()).toBe(1);
  await page.getByRole('button', { name: 'とばす' }).click();
  await expect(page.getByTestId('today-practice-done')).toBeVisible();
});

test('電車yoga：瞑想を選んで始めると、足指yoga → 完全呼吸 → Box Breathing → 選んだ瞑想の順に進む', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=today');
  await page.getByTestId('today-practice-train').click();
  const setup = page.getByTestId('train-yoga-setup');
  await expect(setup.locator('.today-practice-list li')).toHaveCount(4);
  await setup.getByLabel('マインドフルネス瞑想').check();
  await expect(setup.locator('.today-practice-list li').last()).toContainText('マインドフルネス瞑想');
  await setup.getByRole('button', { name: '始める', exact: true }).click();
  await expect(page.locator('.today-practice-dot')).toHaveCount(4);
  await expect(page.locator('.today-practice-head strong')).toContainText('足指yoga');
  await expect(page.getByTestId('today-step-toe-train')).toContainText('足裏の3点を感じる');
  await page.getByRole('button', { name: 'とばす' }).click();
  await expect(page.locator('.today-practice-head strong')).toContainText('完全呼吸');
  await expect(page.getByTestId('today-practice-mudra')).toHaveCount(0);
  await page.getByRole('button', { name: 'とばす' }).click();
  await expect(page.locator('.today-practice-head strong')).toContainText('クンバカ');
  await expect(page.getByTestId('today-practice-mudra')).toContainText('チン・ムドラ');
  await page.getByRole('button', { name: 'とばす' }).click();
  await expect(page.locator('.today-practice-head strong')).toContainText('マインドフルネス瞑想');
  await expect(page.getByTestId('today-step-mindfulness-5min')).toBeVisible();
  await expect(page.getByTestId('today-practice-mudra')).toContainText('ディヤーナ・ムドラ');
});

test('電車yogaの組み立て画面から、バンダの紹介ページを開ける', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=today');
  await page.getByTestId('today-practice-train').click();
  await page.getByTestId('train-yoga-bandha').click();
  await expect(page.getByTestId('bandha-page')).toBeVisible();
  await page.getByTestId('bandha-train').getByRole('button', { name: '電車yogaを開く' }).click();
  await expect(page.getByTestId('train-yoga-setup')).toBeVisible();
});

test('電車yogaの入口リンク（?entry=train）は、組み立て画面を直接開く', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=train');
  await expect(page.getByTestId('train-yoga-setup').locator('.today-practice-list li')).toHaveCount(4);
});
