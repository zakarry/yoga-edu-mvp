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
  // 一覧の上の太陽礼拝のボタンから、太陽礼拝のページへ
  await page.getByTestId('practice-pick-surya').click();
  await expect(page.getByRole('heading', { name: 'インド政府AYUSH省 公認 太陽礼拝' })).toBeVisible();
  // 同じ場所のムドラのボタンから、ムドラの一覧へ
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  await page.getByRole('button', { name: 'アーサナだけ' }).click();
  await page.getByTestId('practice-pick-mudra').click();
  await expect(page.getByTestId('mudra-page')).toBeVisible();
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
  // 2026-12-19: 目的・スタイルの初期選択をやめたので、何も答えない人のおすすめは
  // 初心者向けの「山のポーズ」になる。記憶が効いたかどうかは、理由の1行で見る。
  await expect(page.getByTestId('top-today-why')).toHaveCount(0);
  await page.getByRole('button', { name: 'アーサナだけ' }).click();
  await page.getByTestId('practice-pick-asana').getByRole('button', { name: /山のポーズ/ }).click();
  // 最後まで行う（1分）
  await expect(page.getByTestId('single-asana-done')).toBeVisible({ timeout: 240_000 });
  const logs = await page.evaluate(() => JSON.parse(localStorage.getItem('yoga-ai-practice-local-v1') ?? '[]'));
  expect(logs[0]).toMatchObject({ practice_type: 'asana', practice_name: '山のポーズ', duration_min: 1 });
  // 答えなくても終われる。答えると「先生が覚えていること」と同じ記憶に残り、次のおすすめが変わる
  const memory = () => page.evaluate(() => (JSON.parse(localStorage.getItem('yoga-ai-teacher-memory-v1') ?? '[]') as Array<{ type: string; label: string }>).map((m) => `${m.type}:${m.label}`));
  await expect(page.getByTestId('asana-question')).toContainText('答えなくても大丈夫です');
  expect(await memory()).toEqual([]);
  await page.getByRole('button', { name: 'またやりたい' }).click();
  await expect(page.getByTestId('asana-question')).toContainText('覚えました。次のおすすめに、このアーサナを出します');
  expect(await memory()).toEqual(['favorite_practice:山のポーズ']);
  // 評価し直すと置き換わり、「好き」と「好みではない」が両方残らない。理由の1行は、実際に使った記憶があるときだけ
  await page.getByRole('button', { name: 'これは好みではない' }).click();
  await expect(page.getByTestId('asana-question')).toContainText('おすすめから外します');
  expect(await memory()).toEqual(['disliked_practice:山のポーズ']);
  await page.getByRole('button', { name: 'ホームに戻る' }).click();
  await expect(page.locator('.top-today-title')).not.toContainText('山のポーズ');
  // 2026-12-19: 何も答えない人の既定が「山のポーズ」になったので、それを「好みではない」と
  // 答えると別のアーサナに変わる。変えた理由をその場で言う。
  await expect(page.getByTestId('top-today-why')).toContainText('好みではない');
  // もう一度「またやりたい」に直す（アーサナだけ → 山のポーズ はもう一度行わず、記憶を直接直す代わりにカルテで確認する）
  await page.evaluate(() => localStorage.setItem('yoga-ai-teacher-memory-v1', JSON.stringify([{ id: 'm1', type: 'favorite_practice', label: '山のポーズ', detail: null, source: 'user_reported', active: true, createdAt: new Date().toISOString(), lastConfirmedAt: null }])));
  await page.locator('.mobile-bottom-nav button', { hasText: 'カルテ' }).click();
  await expect(page.getByTestId('karte-remembers')).toContainText('「山のポーズ」はまたやりたい');
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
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

test('先生の記憶を消すと、次のアーサナ選びも元に戻る', async ({ page }) => {
  await homeAsReturner(page);
  const usual = await page.locator('.top-today-title').innerText();
  await page.evaluate(() => localStorage.setItem('yoga-ai-teacher-memory-v1', JSON.stringify([{ id: 'm1', type: 'favorite_practice', label: '山のポーズ', detail: null, source: 'user_reported', active: true, createdAt: new Date().toISOString(), lastConfirmedAt: null }])));
  await page.locator('.mobile-bottom-nav button', { hasText: 'カルテ' }).click();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  await expect(page.locator('.top-today-title')).toContainText('山のポーズ');
  // カルテ → 設定とデータ → 先生が覚えていること で削除
  await page.locator('.mobile-bottom-nav button', { hasText: 'カルテ' }).click();
  await page.getByTestId('karte-remembers').getByRole('button', { name: '確認・変更する' }).click();
  const settings = page.getByTestId('karte-settings');
  await expect(settings).toContainText('山のポーズ');
  await settings.getByRole('button', { name: '削除', exact: true }).first().click();
  await expect(settings).not.toContainText('山のポーズ');
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  expect((await page.locator('.top-today-title').innerText()).replace(/\s+/g, '')).toBe(usual.replace(/\s+/g, ''));
  // 2026-12-19: 記憶を消すと元に戻ること自体が要点。理由の1行が消えることで確かめる。
  await expect(page.getByTestId('top-today-why')).toHaveCount(0);
});
