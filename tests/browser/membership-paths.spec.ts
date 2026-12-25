import { test, expect, type Page } from '@playwright/test';

// 学び・検定から、検定・講座・正会員登録の案内まで。外部の申込画面は開かない。
const APPLY = 'a[href*="mem.yogaorg.jp/ent/"]';
const NOW = '2026-12-26T12:00:00+09:00';

async function openLearn(page: Page, now = NOW, width = 390) {
  const external: string[] = [];
  page.on('request', (r) => { if (!/^(data|blob):/.test(r.url()) && !/^http:\/\/(127\.0\.0\.1|localhost)/.test(r.url())) external.push(r.url()); });
  await page.clock.setFixedTime(new Date(now));
  await page.setViewportSize({ width, height: 844 });
  await page.goto('/learn');
  await expect(page.getByRole('heading', { name: '何から始めますか？' })).toBeVisible();
  return external;
}

for (const width of [320, 360, 390, 768, 1280]) {
  test(`幅${width}：横にはみ出さず、金額と条件が申込ボタンより前にある`, async ({ page }) => {
    await openLearn(page, NOW, width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const card = page.locator('#offer-exam3');
    await expect(card).toContainText('15,840円');
    await expect(card).toContainText('2027年3月1日');
    const apply = card.locator(APPLY);
    await expect(apply).toContainText('3級受験と正会員登録の申込画面へ');
    const y = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!;
    const a = await y(apply);
    for (const sel of ['.offer-cost', '.offer-conditions', '.offer-official']) {
      const b = await y(card.locator(sel));
      expect(b.y + b.height, sel).toBeLessThanOrEqual(a.y + 1);
    }
    expect(a.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator('#offer-manager')).toContainText('27,500円');
    await expect(page.locator('#offer-manager').locator(APPLY)).toHaveCount(1);
    await page.getByText('退会の方法と、会費の返還').click();
    await expect(page.locator('.membership-cancel')).toContainText('一度納めた会費は、退会しても返還されません');
  });
}

test('既存会員を選ぶと申込が消え、再読込しても戻らない。外せば戻る', async ({ page }) => {
  await openLearn(page);
  const box = page.getByRole('checkbox', { name: /すでに正会員の方/ });
  await box.focus();
  await page.keyboard.press('Space');
  await expect(box).toBeChecked();
  await expect(page.locator(APPLY)).toHaveCount(0);
  await expect(page.getByRole('link', { name: /連盟に問い合わせる/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('checkbox', { name: /すでに正会員の方/ })).toBeChecked();
  await expect(page.locator(APPLY)).toHaveCount(0);
  await page.getByRole('checkbox', { name: /すでに正会員の方/ }).uncheck();
  await expect(page.locator('#offer-exam3').locator(APPLY)).toHaveCount(1);
});

test('掲載の期限が切れたら、金額と申込を隠して公式の条件だけを案内する', async ({ page }) => {
  await openLearn(page, '2027-01-26T00:00:00+09:00');
  await expect(page.locator(APPLY)).toHaveCount(0);
  for (const id of ['exam3', 'manager', 'membership']) {
    await expect(page.locator(`#offer-${id}`)).toHaveAttribute('data-state', 'expired');
    await expect(page.locator(`#offer-${id}`)).not.toContainText(/[0-9]円/);
    await expect(page.locator(`#offer-${id} .offer-official`)).toBeVisible();
  }
});

test('一覧の「ヨガ検定3級 申込」は、条件のカードへ動く。キーボードだけでも進める', async ({ page }) => {
  await openLearn(page);
  await page.getByRole('button', { name: 'ヨガ検定3級 申込' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#offer-exam3')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#offer-exam3 .offer-official')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#offer-exam3 .offer-apply')).toBeFocused();
});

test('解析に協力していないとき、この画面から外部の計測へ通信しない', async ({ page }) => {
  const external = await openLearn(page);
  await page.locator('#offer-exam3').scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelectorAll('a[target=_blank]').forEach((a) => a.addEventListener('click', (e) => e.preventDefault())));
  await page.locator('#offer-exam3 .offer-official').click();
  await page.locator('#offer-exam3 .offer-apply').click();
  await page.waitForTimeout(500);
  expect(external.filter((u) => /google-analytics|googletagmanager|doubleclick|yogaorg\.jp/.test(u))).toEqual([]);
});

test('別の画面から戻っても、案内がそのまま使える', async ({ page }) => {
  await openLearn(page);
  await page.getByRole('button', { name: 'ヨガAIドリル（検定対策）' }).click();
  await expect(page.locator('#learn-start')).toHaveCount(0);
  await page.goBack();
  await expect(page.locator('#offer-exam3')).toBeVisible();
  await expect(page.locator('#offer-exam3').locator(APPLY)).toHaveCount(1);
});
