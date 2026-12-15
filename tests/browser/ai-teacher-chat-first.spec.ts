import { test, expect } from '@playwright/test';

test('AI先生のアイコンから開くと、初めてでも会話だけが出て、すぐ話しかけられる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.mobile-bottom-nav button', { hasText: 'AI先生' }).click();
  await expect(page.getByTestId('ai-teacher-chat-focus')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'What’s up, Yogi?' })).toBeVisible();
  await expect(page.getByText('今日はどうしますか？')).toBeVisible();
  // 2026-12-16: 初回の説明3行は削除した（下の例が実物で見せるので、言葉で説明しない）。
  await expect(page.locator('.ai-teacher-chat-first-note')).toHaveCount(0);
  await expect(page.getByText('あなたのAI先生', { exact: true })).toHaveCount(0);
  await expect(page.locator('.ai-teacher-step-nav')).toHaveCount(0);
  await expect(page.getByText('STEP 5 — 先生と対話')).toHaveCount(0);
  await expect(page.locator('.ai-teacher-chat-chips button')).toHaveCount(5);
  // このページの主役は会話なので、入力欄が例より上にあること。
  const inputY = (await page.locator('.ai-teacher-chat-input-row').boundingBox())!.y;
  const chipsY = (await page.locator('.ai-teacher-chat-chips-under').boundingBox())!.y;
  expect(chipsY).toBeGreaterThan(inputY);
  await expect(page.getByLabel('AI先生へのメッセージ')).toBeVisible();

  await page.locator('.ai-teacher-chat-chips button', { hasText: '寝る前にゆるめたい' }).click();
  await expect(page.locator('.chat-message.user', { hasText: '寝る前にゆるめたい' })).toBeVisible();

  await page.getByRole('button', { name: '設定・記録' }).click();
  await expect(page.locator('.ai-teacher-step-nav')).toBeVisible();
});

test('AI先生の「今日のヨガを始める」は、今日の実践（HYPの順の一続き）を開く', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.mobile-bottom-nav button', { hasText: 'AI先生' }).click();
  await page.getByRole('button', { name: '今日のヨガを始める' }).click();
  await expect(page.getByTestId('today-practice-intro')).toBeVisible();
  await expect(page.locator('.today-practice-list li')).toHaveCount(5);
});

test('AI先生で「設定・記録」を開いたあと、下のAI先生をもう一度押すと会話に戻る', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const tab = page.locator('.mobile-bottom-nav button', { hasText: 'AI先生' });
  await tab.click();
  await page.getByRole('button', { name: '設定・記録' }).click();
  await expect(page.getByRole('button', { name: '今日のヨガを始める' })).toHaveCount(0);
  await tab.click();
  await expect(page.getByRole('button', { name: '今日のヨガを始める' })).toBeVisible();
  await expect(page.getByPlaceholder('AI先生に話しかける')).toBeVisible();
});

test('LINEのリッチメニュー：AI先生は会話、今日のヨガは今日の実践が開く', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=teacher');
  await expect(page.getByPlaceholder('AI先生に話しかける')).toBeVisible();
  await expect(page.getByText('あなたのAI先生')).toHaveCount(0);
  await page.goto('/?entry=today');
  await expect(page.getByTestId('today-practice-intro')).toBeVisible();
});

test('AI先生に「電車でヨガしたい」と話しかけると、電車yogaを案内し、ボタンで組み立て画面が開く', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.mobile-bottom-nav button', { hasText: 'AI先生' }).click();
  await page.getByPlaceholder('AI先生に話しかける').fill('電車でヨガしたい');
  await page.getByRole('button', { name: '送信' }).click();
  await expect(page.locator('.ai-teacher-chat-messages')).toContainText('乗り物の中なら「電車yoga」があります');
  await page.getByRole('button', { name: '電車yogaを始める' }).click();
  await expect(page.getByTestId('train-yoga-setup').locator('.today-practice-list li')).toHaveCount(4);
});

test('AI先生に「会社の椅子でできることは？」と話しかけても、電車yogaを案内する', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.mobile-bottom-nav button', { hasText: 'AI先生' }).click();
  await page.getByPlaceholder('AI先生に話しかける').fill('会社の椅子でできることは？');
  await page.getByRole('button', { name: '送信' }).click();
  await expect(page.locator('.ai-teacher-chat-messages')).toContainText('座ったままなら「電車yoga」が使えます');
  await page.getByRole('button', { name: '電車yogaを始める' }).click();
  await expect(page.getByTestId('train-yoga-setup')).toBeVisible();
});
