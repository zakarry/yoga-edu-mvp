import { test, expect } from '@playwright/test';

test('カルテ：1画面でいまの自分・次の一歩・ヨガの活動が見え、設定とデータは別画面', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  // まだ診断していない人：診断のボタン1つ
  await page.locator('.mobile-bottom-nav button', { hasText: 'カルテ' }).click();
  await expect(page.getByTestId('karte-first')).toBeVisible();
  await page.getByTestId('karte-first').getByRole('button', { name: '無料診断を始める' }).click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  // 記録を2日ぶん置く（今日と昨日）
  await page.evaluate(() => {
    const day = (offset: number) => new Date(Date.now() - offset * 86_400_000).toISOString();
    localStorage.setItem('yoga-ai-practice-local-v1', JSON.stringify([
      { id: 'a', practice_type: 'asana', practice_name: '山のポーズ', duration_min: 1, created_at: day(0) },
      { id: 'b', practice_type: 'dhyana', practice_name: '数息観', duration_min: 5, created_at: day(0) },
      { id: 'c', practice_type: 'asana', practice_name: '山のポーズ', duration_min: 1, created_at: day(1) },
    ]));
    localStorage.setItem('yoga-ai-teacher-memory-v1', JSON.stringify([{ id: 'm1', type: 'favorite_practice', label: '山のポーズ', detail: null, source: 'user_reported', active: true, createdAt: new Date().toISOString(), lastConfirmedAt: null }]));
  });
  await page.locator('.mobile-bottom-nav button', { hasText: 'カルテ' }).click();
  const karte = page.getByTestId('karte');
  await expect(karte.locator('h1')).toHaveCount(1);
  await expect(page.getByTestId('karte-now').locator('.karte-bar-row')).toHaveCount(5);
  await expect(page.getByTestId('karte-now').locator('.karte-bar-row.is-focus')).toHaveCount(1);
  const activity = page.getByTestId('karte-activity');
  // 2026-12-19: 一番上は「今週」と「前回の実践」。連続日数は下の控えめな欄へ移した。
  await expect(activity).toContainText('今週練習した日');
  await expect(page.getByTestId('karte-last-practice')).toContainText('アーサナと瞑想');
  await expect(activity).toContainText('続けて練習');
  await expect(activity).toContainText('これまでに練習した日');
  // ヨガの活動が「いまの自分」より上にある
  const order = await page.evaluate(() => {
    const a = document.querySelector('[data-testid="karte-activity"]')!;
    const now = document.querySelector('[data-testid="karte-now"]')!;
    return a.compareDocumentPosition(now) & Node.DOCUMENT_POSITION_FOLLOWING ? 'activity-first' : 'now-first';
  });
  expect(order).toBe('activity-first');
  await expect(activity).toContainText('山のポーズ');
  await expect(activity).toContainText('このスマホだけに記録しています');
  await expect(page.getByTestId('karte-remembers')).toContainText('「山のポーズ」はまたやりたい');
  // ページの長さ：以前は約5,300px
  const height = await page.evaluate(() => document.querySelector('.mypage-shell')!.getBoundingClientRect().height);
  expect(height).toBeLessThan(2200);
  // 設定とデータは別画面で、戻れる
  await karte.getByRole('button', { name: '設定とデータ' }).click();
  await expect(page.getByTestId('karte-settings')).toContainText('自分のデータを見る・消す');
  await page.getByRole('button', { name: '← カルテに戻る' }).click();
  // 次の一歩はホームと同じ今日の実践
  await page.getByTestId('karte-next').getByRole('button', { name: '今日の実践へ' }).click();
  await expect(page.getByTestId('today-practice-intro')).toBeVisible();
});

test('カルテ：週の目標・私の定番・アプリ以外の記録', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.evaluate(() => {
    const day = (o: number) => new Date(Date.now() - o * 86_400_000).toISOString();
    localStorage.setItem('yoga-ai-practice-local-v1', JSON.stringify([
      { id: 'a', practice_type: 'asana', practice_name: '山のポーズ', duration_min: 1, created_at: day(0) },
      { id: 'b', practice_type: 'asana', practice_name: '山のポーズ', duration_min: 1, created_at: day(2) },
      { id: 'c', practice_type: 'asana', practice_name: '三角のポーズ', duration_min: 1, created_at: day(3) },
    ]));
  });
  await page.locator('.mobile-bottom-nav button', { hasText: 'カルテ' }).click();
  const activity = page.getByTestId('karte-activity');

  // 週の目標：自分で決める。達していないときも、数えた事実だけ
  await activity.getByRole('button', { name: '週の目標を決める' }).click();
  await activity.getByRole('button', { name: '毎日' }).click();
  await expect(activity).toContainText('目標 毎日');
  await expect(activity).not.toContainText('足りません');
  await activity.getByRole('button', { name: '週の目標を変える' }).click();
  await activity.getByRole('button', { name: '週1日' }).click();
  await expect(activity).toContainText('自分で決めた目標（週1日）に届きました');

  // アプリ以外のヨガ：今日の記録に足せる
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('yoga-ai-practice-local-v1') ?? '[]').length);
  await activity.getByRole('button', { name: '教室など、アプリ以外で行ったヨガを記録する' }).click();
  await activity.getByRole('button', { name: '呼吸', exact: true }).click();
  await expect(activity).toContainText('今日の記録に足しました');
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('yoga-ai-practice-local-v1') ?? '[]'));
  expect(logs.length).toBe(before + 1);
  expect(logs[0]).toMatchObject({ practice_type: 'pranayama', practice_name: 'アプリ以外のヨガ' });
  await expect(activity).toContainText('呼吸1日');

  // 私の定番：よく行うアーサナから、すぐ始められる
  const regulars = page.getByTestId('karte-regulars');
  await expect(regulars.locator('.karte-regular')).toHaveCount(2);
  await regulars.getByRole('button', { name: /山のポーズ/ }).click();
  await expect(page.getByTestId('single-asana')).toBeVisible();
});

test('しばらく空いた人のホームは「おかえりなさい」', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  await expect(page.getByTestId('top-today-card')).toContainText('あなたの今日');
  await page.evaluate(() => {
    localStorage.setItem('yoga-ai-practice-local-v1', JSON.stringify([
      { id: 'a', practice_type: 'asana', practice_name: '山のポーズ', duration_min: 1, created_at: new Date(Date.now() - 9 * 86_400_000).toISOString() },
    ]));
  });
  await page.reload();
  await expect(page.getByTestId('top-today-card')).toContainText('おかえりなさい');
  await expect(page.getByTestId('top-today-back')).toContainText('9日ぶり');
  await expect(page.getByRole('button', { name: '今日の実践を始める' })).toBeVisible();
});
