import { test, expect } from '@playwright/test';

/*
  2026-12-23（第5段階）: 390px で実測したところ、10px の文字と 32px に満たない
  ボタンがあった。文字の位置や並びは変えずに、読める／押せる大きさにする。
  本文や説明文の行の中にあるリンクは、44px にすると行間が崩れるので触っていない。
*/

for (const path of ['/sacred', '/learn', '/teacher-diagnosis', '/today', '/mudra']) {
  test(`${path} に 11px 未満の文字が無い`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    await page.waitForTimeout(900);
    const small = await page.locator('main').evaluate((m) =>
      [...m.querySelectorAll('*')]
        .filter((e) => {
          const fs = parseFloat(getComputedStyle(e).fontSize);
          return fs < 11 && [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
        })
        .map((e) => `${e.className} ${e.textContent!.trim().slice(0, 12)}`),
    );
    expect(small, '小さすぎる文字').toEqual([]);
  });
}

test('戻るボタンと目次のチップは、指で押せる高さがある', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/learn');
  await page.waitForTimeout(900);
  for (const sel of ['.page-header-back', '.section-toc-chip']) {
    const box = await page.locator(sel).first().boundingBox();
    expect(box?.height ?? 0, sel).toBeGreaterThanOrEqual(44);
  }
});

test('横スクロールは出ない', async ({ page }) => {
  for (const w of [320, 390, 768]) {
    await page.setViewportSize({ width: w, height: 844 });
    for (const p of ['/', '/sacred', '/learn']) {
      await page.goto(p);
      await page.waitForTimeout(600);
      const over = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(over, `${p} を幅${w}px で`).toBe(false);
    }
  }
});
