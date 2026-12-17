import { test, expect } from '@playwright/test';

// 2026-12-17: 実践のあとに一言だけ聞く。合っていたかを記録に残し、
// 次に出す長さや強さを寄せていく手がかりにする。
test('実践を終えると「今日のはどうでしたか？」が、記録ボタンの上に出る', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=teacher');
  await page.locator('.ai-teacher-chat-chips button', { hasText: '呼吸だけ5分' }).click();
  await page.locator('.chat-cta-btn').click();
  await expect(page.getByRole('heading', { name: '完全なヨガ呼吸を実践する' })).toBeVisible();

  await page.getByRole('button', { name: '完了して記録する' }).first().click();

  const ask = page.locator('.practice-fit-ask');
  await expect(ask).toBeVisible();
  await expect(ask).toContainText('今日のはどうでしたか？');
  for (const label of ['ちょうどよかった', '少しきつかった', '物足りなかった']) {
    await expect(ask.getByRole('button', { name: label })).toBeVisible();
  }

  // 任意なので、選ばなくても記録ボタンは押せる。
  const save = page.getByRole('button', { name: '記録して完了する' });
  await expect(save).toBeEnabled();

  // 2026-12-17: 完了画面に、空の「今日のプログラム」と「0 / 0 全完了」と
  // 「全プログラム完了！」が出ていた。呼吸ひとつの実践には、どれも当たらない。
  await expect(page.getByText('プログラムがまだありません。')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'プログラムを生成する' })).toHaveCount(0);
  await expect(page.getByText('0 / 0 全完了')).toHaveCount(0);
  await expect(page.getByText('全プログラム完了！')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '完全なヨガ呼吸 完了！' })).toBeVisible();

  // 選ぶと印が付き、もう一度押すと取り消せる。
  const pick = ask.getByRole('button', { name: '少しきつかった' });
  await pick.click();
  await expect(pick).toHaveAttribute('aria-pressed', 'true');
  await pick.click();
  await expect(pick).toHaveAttribute('aria-pressed', 'false');
});
