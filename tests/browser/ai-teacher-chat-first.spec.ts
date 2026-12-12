import { test, expect } from '@playwright/test';

test('AI先生のアイコンから開くと、会話だけが出て、すぐ話しかけられる', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('yogai-ai-teacher-intro-seen-v1', '1'); } catch { /* ignore */ } });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.mobile-bottom-nav button', { hasText: 'AI先生' }).click();
  await expect(page.getByTestId('ai-teacher-chat-focus')).toBeVisible();
  await expect(page.getByText('今日はどうしますか？')).toBeVisible();
  await expect(page.locator('.ai-teacher-step-nav')).toHaveCount(0);
  await expect(page.getByText('STEP 5 — 先生と対話')).toHaveCount(0);
  await expect(page.locator('.ai-teacher-chat-chips button')).toHaveCount(4);
  await expect(page.getByLabel('AI先生へのメッセージ')).toBeVisible();

  await page.locator('.ai-teacher-chat-chips button', { hasText: '寝る前にゆるめたい' }).click();
  await expect(page.locator('.chat-message.user', { hasText: '寝る前にゆるめたい' })).toBeVisible();

  await page.getByRole('button', { name: '設定・記録' }).click();
  await expect(page.locator('.ai-teacher-step-nav')).toBeVisible();
});
