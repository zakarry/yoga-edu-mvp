import { test, expect } from '@playwright/test';

/*
  2026-12-23（第5段階）: 19ページ中13ページに見出し（h1）が無かった。
  読み上げも検索も、そのページが何のページかを取れない状態だった。
  各ページのヒーローの h2 を h1 に変えた（見た目は変えていない）。
*/
const PAGES = [
  '/', '/search', '/diagnosis', '/today', '/mudra', '/asana', '/breath', '/meditation',
  '/pro-yoga', '/pro-yoga/drill', '/teacher-diagnosis', '/terms', '/privacy',
  '/listing', '/listing/teacher', '/sacred', '/sacred/kudaka-island', '/learn', '/train',
];

for (const path of PAGES) {
  test(`${path} に見出しが1つある`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page.waitForTimeout(800);
    const h1 = page.locator('main h1');
    const visible = await h1.evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height > 0).length);
    expect(visible, '見出しの数').toBe(1);
    const text = (await h1.first().innerText()).trim();
    expect(text.length, '見出しが空').toBeGreaterThan(0);
  });
}

test('見出しの大きさは、変える前と同じ', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  // .compact-hero は自分で 24px と決めている。それ以外のヒーローは h2 と同じ clamp。
  await page.goto('/terms');
  expect(await page.locator('main h1').evaluate((e) => Math.round(parseFloat(getComputedStyle(e).fontSize)))).toBe(24);
  await page.goto('/pro-yoga');
  expect(await page.locator('main h1').evaluate((e) => Math.round(parseFloat(getComputedStyle(e).fontSize)))).toBe(26);
});
