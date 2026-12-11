import { test, expect } from '@playwright/test';

test('診断は①のあとに②があり、チェックした「したいこと」の質問だけが出て、選んだことが記録に残る', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await expect(page.getByTestId('diagnosis-part-1')).toBeVisible();
  await expect(page.getByTestId('diagnosis-part-2')).toBeVisible();
  await expect(page.getByTestId('intent-teacher-questions')).toHaveCount(0);
  await expect(page.getByText('通いたいエリア')).toHaveCount(0);

  await page.locator('[data-intent="teacher"]').click();
  await expect(page.getByTestId('intent-teacher-questions')).toBeVisible();
  await expect(page.getByText('通いたいエリア')).toBeVisible();
  await page.locator('[data-intent="learn"]').click();
  await expect(page.getByTestId('intent-learn-questions')).toBeVisible();
  await page.locator('[data-intent="teacher"]').click();
  await expect(page.getByTestId('intent-teacher-questions')).toHaveCount(0);

  await page.getByRole('button', { name: '診断結果を見る' }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('yoga-japan-diagnosis-history-v1') || '[]')[0]?.input?.intents);
  expect(saved).toEqual(['learn']);
});

for (const [label, picks, teacherLater, teach] of [
  ['自分で続けたい だけ', ['self'], true, false],
  ['先生・教室を探したい', ['teacher'], false, false],
  ['教えたい', ['self', 'teach'], true, true],
] as const) {
  test(`結果の「次の一歩」は②に合わせる: ${label}`, async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
    for (const p of picks) await page.locator(`[data-intent="${p}"]`).click();
    await page.getByRole('button', { name: '診断結果を見る' }).click();
    for (const n of ['あとで決める', '保存しない', '閉じる']) { const b = page.getByRole('button', { name: n }); if (await b.count()) { await b.first().click().catch(() => {}); break; } }
    await expect(page.getByTestId('result-teacher-later')).toHaveCount(teacherLater ? 1 : 0);
    await expect(page.getByText('近くの教室・先生・イベント')).toHaveCount(teacherLater ? 0 : 1);
    await expect(page.getByTestId('result-teach')).toHaveCount(teach ? 1 : 0);
  });
}

test('先生探しを選ばなかった人は、見ていない「どこで習いたいか」の初期値が答えとして残らない', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.locator('[data-intent="self"]').click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('yoga-japan-diagnosis-history-v1') || '[]')[0]);
  expect(rec.input.participationModes).toEqual([]);
  expect(rec.result.typeName).not.toContain('スクール');
});
