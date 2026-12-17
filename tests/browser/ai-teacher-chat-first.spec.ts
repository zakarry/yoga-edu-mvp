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

// 2026-12-17: 「瞑想だけ5分」でボタンは出ていたが、押すと空の「今日のプログラム」
// 画面に移るだけで何も始まらなかった。ボタンが実践まで届くことを見張る。
test('AI先生の「瞑想だけ5分」は、ボタンから5分の瞑想が実際に始まる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=teacher');
  await page.locator('.ai-teacher-chat-chips button', { hasText: '瞑想だけ5分' }).click();
  await expect(page.locator('.chat-message.teacher')).toContainText('数息観（5分）から始めましょう');
  const cta = page.locator('.chat-cta-btn');
  await expect(cta).toHaveText('数息観を始める');
  await cta.click();
  await expect(page.getByRole('heading', { name: '数息観を実践する' })).toBeVisible();
  // 空のプログラム画面に落ちていないこと（これが直す前の姿だった）。
  await expect(page.getByText('プログラムがまだありません。')).toHaveCount(0);
});

test('AI先生の「呼吸だけ5分」も、ボタンから呼吸法が実際に始まる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=teacher');
  await page.locator('.ai-teacher-chat-chips button', { hasText: '呼吸だけ5分' }).click();
  const cta = page.locator('.chat-cta-btn');
  await expect(cta).toHaveText('完全なヨガ呼吸を始める');
  await cta.click();
  await expect(page.getByRole('heading', { name: '完全なヨガ呼吸を実践する' })).toBeVisible();
  // 呼吸の実践画面そのものに入っていること（ラウンド表示は呼吸法だけに出る）。
  await expect(page.getByText('ラウンド 1 / 4')).toBeVisible();
  // 2026-12-17: 画面の下に空の「今日のプログラム」が残っていた。実践中は出さない。
  await expect(page.getByText('プログラムがまだありません。')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'プログラムを生成する' })).toHaveCount(0);
});
