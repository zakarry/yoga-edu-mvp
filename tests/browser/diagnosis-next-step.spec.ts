import { test, expect } from '@playwright/test';

// 2026-12-19: 診断結果の一番上を「次の一歩」にした。
// ①おすすめの実践1つ ②本人の答えから作った理由 ③その実践を始めるボタン の順。
test('未ログインの初回診断：結果の一番上が「次の一歩」で、押すと実践が始まる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();

  // 年代・性別は未選択から始まる（答えていないことを答えとして残さない）
  await expect(page.locator('label.field', { hasText: '年代' }).locator('select')).toHaveValue('');
  await expect(page.locator('label.field', { hasText: '性別' }).locator('select')).toHaveValue('');
  await expect(page.locator('label.field', { hasText: '年代' }).locator('option', { hasText: '回答しない' })).toHaveCount(1);

  await page.getByRole('button', { name: '診断結果を見る' }).click();

  const next = page.getByTestId('result-next-step');
  await expect(next).toBeVisible();
  // 一番上にある
  const first = await page.evaluate(() => {
    const n = document.querySelector('[data-testid="result-next-step"]')!;
    const hero = document.querySelector('.result-type-panel')!;
    return n.compareDocumentPosition(hero) & Node.DOCUMENT_POSITION_FOLLOWING ? 'next-first' : 'hero-first';
  });
  expect(first).toBe('next-first');

  await expect(next.locator('h1')).toContainText('今日のあなたには');
  const reason = await page.getByTestId('result-next-step-reason').textContent();
  expect(reason).toMatch(/からです。$/);
  // 答えていない年代・性別を理由にしない
  expect(reason).not.toContain('年代');
  expect(reason).not.toContain('性別');

  const start = page.getByTestId('result-next-step-start');
  const label = (await start.textContent()) ?? '';
  expect(label).toMatch(/を始める$/);
  await start.click();
  // AI先生のトップや会話入力ではなく、実践の画面へ入る
  await expect(page.getByTestId('result-next-step')).toHaveCount(0);
  await expect(page.locator('.ai-teacher-chat-input-row')).toHaveCount(0);
});

test('2回目は前回の結果が出て、「もう一度診断する」で設問に戻れる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await expect(page.getByTestId('result-next-step')).toBeVisible();

  // 入口から開き直す（LINEのタイルと同じ入口）
  await page.goto('/?entry=diagnosis');
  // 白紙の設問ではなく、前回の結果
  await expect(page.getByTestId('result-next-step')).toBeVisible();
  await expect(page.getByTestId('diagnosis-part-1')).toHaveCount(0);

  const retake = page.getByRole('button', { name: 'もう一度診断する' });
  await retake.scrollIntoViewIfNeeded();
  await retake.click();
  await expect(page.getByTestId('diagnosis-part-1')).toBeVisible();
});

test('ログインと「カルテに残す」の案内は、次の一歩より下にある', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  const order = await page.evaluate(() => {
    const next = document.querySelector('[data-testid="result-next-step"]');
    const save = document.querySelector('.diagnosis-login-card, [data-testid="diagnosis-save-prompt"], .diagnosis-save-card');
    if (!next || !save) return 'no-card';
    return next.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING ? 'next-first' : 'card-first';
  });
  expect(['next-first', 'no-card']).toContain(order);
});

// 2026-12-19: カルテの「いまの自分」は、記録が無いときに理由と最初の一歩を出す。
test('カルテ：記録が無いときは、空欄の理由と最初の一歩が分かる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.locator('.mobile-bottom-nav button', { hasText: 'カルテ' }).click();

  await expect(page.getByTestId('karte-trend-empty')).toContainText('実践の記録はまだありません');
  await expect(page.getByTestId('karte-trend')).toHaveCount(0);
  await expect(page.getByTestId('karte-activity')).toContainText('まだ記録がありません');
  await expect(page.getByTestId('karte-next').getByRole('button', { name: '今日の実践へ' })).toBeVisible();
});

// 2026-12-19: 「1分の瞑想を始める」を押すと瞑想一覧が先に出て、開始欄が画面外の下にあった。
test('診断結果から瞑想に入ると、開始欄が一覧より上にあり、すぐ見える', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();

  const title = await page.getByTestId('result-next-step').locator('h1').textContent();
  expect(title).toMatch(/^今日のあなたには、.+から。$/);

  const start = page.getByTestId('result-next-step-start');
  const label = (await start.textContent())?.trim() ?? '';
  await start.click();

  const practice = page.locator('#meditation-practice');
  if (await practice.count() === 0) {
    // おすすめが瞑想でないときは、この確認は瞑想ページに限る
    return;
  }
  // 一覧より上にある
  const order = await page.evaluate(() => {
    const p = document.querySelector('#meditation-practice')!;
    const list = document.querySelector('[data-testid="meditation-list"]')!;
    return p.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING ? 'practice-first' : 'list-first';
  });
  expect(order).toBe('practice-first');
  // 実践名・時間・開始が画面の上のほうに見えている
  const box = await practice.boundingBox();
  expect(box!.y).toBeLessThan(844);
  // 上部の説明が、選んだ実践に合っている（一律「5分間の瞑想」ではない）
  const hero = await page.locator('.compact-hero p').first().textContent();
  expect(hero).not.toContain('5分間の瞑想を音声ガイド');
  const name = label.replace(/^\d+分(\d+秒)?の/, '').replace(/を始める$/, '');
  expect(hero).toContain(name);
});

// 2026-12-19: 診断ですすめた実践に、ホームから直接戻れるようにした。
test('ホームから、診断ですすめた実践をそのまま始められる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.getByRole('button', { name: '無料AI診断を始める' }).first().click();
  // 呼吸・瞑想がすすめられる答えにする
  await page.getByRole('button', { name: '瞑想・呼吸法', exact: true }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();

  const label = (await page.getByTestId('result-next-step-start').textContent())?.replace(/を始める$/, '').trim() ?? '';
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();

  const entry = page.getByTestId('top-today-diagnosis-practice');
  await expect(entry).toBeVisible();
  await expect(entry).toContainText(label);
  // 今日の実践の入口は残っている
  await expect(page.getByRole('button', { name: '今日の実践を始める' })).toBeVisible();

  await entry.click();
  // 探し直さずに、その実践の画面へ入る
  await expect(page.getByTestId('top-today-diagnosis-practice')).toHaveCount(0);
});
