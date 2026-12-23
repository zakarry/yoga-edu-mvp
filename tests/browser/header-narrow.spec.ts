import { test, expect } from '@playwright/test';

/*
  2026-12-24（第5段階）: 769〜874px で、ナビの行（幅655px）が入れ物（541px）に
  収まらず左へはみ出し、ロゴの「Yoga Organization of Japan」の上に
  「ログイン / 無料会員登録」が8px重なっていた。
  重なりは見た目だけの問題ではなく、上に乗った方しか押せなくなる。
*/

const 幅 = [320, 360, 390, 768, 769, 800, 874, 900, 1024, 1366];

for (const w of 幅) {
  test(`${w}px でヘッダーの中身が重ならない`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(900);
    const 重なり = await page.evaluate(() => {
      const 見える = (e: Element) => {
        const b = e.getBoundingClientRect();
        return b.width > 0 && b.height > 0;
      };
      const items = [
        ...document.querySelectorAll(
          '.topbar button, .topbar .auth-area, .topbar .brandmark-sub, .topbar .brandmark-main',
        ),
      ].filter(見える);
      const out: string[] = [];
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          if (items[i].contains(items[j]) || items[j].contains(items[i])) continue;
          const a = items[i].getBoundingClientRect();
          const c = items[j].getBoundingClientRect();
          const ox = Math.min(a.right, c.right) - Math.max(a.left, c.left);
          const oy = Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top);
          if (ox > 2 && oy > 2) {
            out.push(`${items[i].textContent?.trim().slice(0, 10)} × ${items[j].textContent?.trim().slice(0, 10)}`);
          }
        }
      }
      return out;
    });
    expect(重なり, 'ヘッダーで重なっている組み合わせ').toEqual([]);
  });
}

test('ヘッダーが画面の外にはみ出さない', async ({ page }) => {
  for (const w of 幅) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(700);
    const はみ出し = await page.evaluate(() => {
      const docW = document.documentElement.clientWidth;
      return [...document.querySelectorAll('.topbar button, .topbar .auth-area')]
        .filter((e) => {
          const b = e.getBoundingClientRect();
          return b.width > 0 && (b.right > docW + 0.5 || b.left < -0.5);
        })
        .map((e) => e.textContent?.trim().slice(0, 12));
    });
    expect(はみ出し, `${w}px`).toEqual([]);
  }
});

test('ヘッダーが高くなりすぎない', async ({ page }) => {
  // 769〜899px は、ナビを横幅いっぱいの1行に置いて直した。2行に折り返すと
  // 159px まで伸びてしまうので、元の高さ（109px）から増えていないことを見る。
  for (const w of [769, 800, 874]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.goto('/');
    await page.waitForTimeout(700);
    const 高さ = await page.locator('.topbar').evaluate((e) => e.getBoundingClientRect().height);
    expect(高さ, `${w}px のヘッダーの高さ`).toBeLessThanOrEqual(115);
  }
});
