import { test, expect } from '@playwright/test';

// 2026-12-18: 音声エンジンの内部表示が一般の利用者にも見えていた。
test('実践画面に、音声エンジンの内部表示を出さない', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=teacher');
  await page.locator('.ai-teacher-chat-chips button', { hasText: '呼吸だけ5分' }).click();
  await page.locator('.chat-cta-btn').click();
  await expect(page.getByRole('heading', { name: '完全なヨガ呼吸を実践する' })).toBeVisible();

  for (const t of ['engine:', 'speechSynthesis:', 'voices:', 'context:']) {
    await expect(page.getByText(t, { exact: false })).toHaveCount(0);
  }
  // 実践そのものは動いたまま。
  await expect(page.getByText('ラウンド 1 / 4')).toBeVisible();
});
