import { test, expect, type Page } from '@playwright/test';

/**
 * 2026-12-22: 共有と再読み込みのためのURL。
 * あわせて、どのURLで開いても最初にホームの中身が一瞬出ていた件
 * （聖地の記事で見つかった）を見張る。
 */

/** ホームにだけ出る言葉。これが他のURLの読み込み中に出たら、一瞬ホームが出ている。 */
const HOME_ONLY = /今日、何をする|自分に合うヨガは/;

/** 読み込みの最初から、mainの中身を細かく見る。 */
async function bodyDuringLoad(page: Page, path: string): Promise<string[]> {
  const seen: string[] = [];
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 14; i++) {
    seen.push(
      await page.evaluate(() => {
        const m = document.querySelector('main');
        return m ? m.innerText.trim().slice(0, 40) : '';
      }),
    );
    await page.waitForTimeout(90);
  }
  return seen;
}

test('ホームの目印は、ホームに出る（この試験が空振りしないことの確認）', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const seen = await bodyDuringLoad(page, '/');
  expect(seen.some((t) => HOME_ONLY.test(t))).toBe(true);
});

const PAGES: Array<{ path: string; title: RegExp; heading: RegExp }> = [
  { path: '/terms', title: /利用規約/, heading: /利用規約/ },
  { path: '/privacy', title: /プライバシーポリシー/, heading: /プライバシーポリシー/ },
  { path: '/pro-yoga', title: /プロYoga検定/, heading: /プロフェッショナルYoga検定/ },
  { path: '/pro-yoga/drill', title: /ドリル/, heading: /ドリル/ },
  { path: '/teacher-diagnosis', title: /先生AI診断/, heading: /先生AI診断/ },
  { path: '/listing', title: /掲載の登録/, heading: /掲載するカテゴリ/ },
  { path: '/listing/teacher', title: /先生として登録/, heading: /先生登録/ },
  { path: '/listing/school', title: /スクールを登録/, heading: /スクール登録/ },
  { path: '/listing/event', title: /イベントを登録/, heading: /イベント登録/ },
  { path: '/listing/club', title: /ヨガクラブを登録/, heading: /ヨガクラブ登録/ },
  { path: '/asana', title: /アーサナだけ/, heading: /やりたいアーサナ/ },
  { path: '/breath', title: /呼吸だけ/, heading: /やりたい呼吸法/ },
  { path: '/meditation', title: /瞑想だけ/, heading: /瞑想ガイド/ },
];

for (const { path, title, heading } of PAGES) {
  test(`${path} を開くと、その画面に入る（ホームを挟まない）`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const seen = await bodyDuringLoad(page, path);
    expect(seen.some((t) => HOME_ONLY.test(t)), `読み込み中にホームが出た: ${path}`).toBe(false);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('main').getByRole('heading', { name: heading }).first()).toBeVisible();
    // 再読み込みしても同じ画面に戻る（共有されたURLが使える）。
    await page.reload();
    await expect(page.locator('main').getByRole('heading', { name: heading }).first()).toBeVisible();
    expect(new URL(page.url()).pathname.replace(/\/$/, '')).toBe(path);
  });
}

test('これまでの ?entry= も動く', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/?entry=teacher-diagnosis');
  await expect(page.locator('main').getByRole('heading', { name: /先生AI診断/ }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/teacher-diagnosis$/);
});

test('運営用の画面は、URLを打たれても最初の描画では出さない', async ({ page }) => {
  await page.goto('/?entry=moderation');
  await page.waitForTimeout(1200);
  // ログインが要る画面なので、入れないこと自体は正しい。
  // ここで見張るのは「最初の描画でいきなり運営画面を出さない」こと。
  await expect(page.locator('main')).not.toContainText('掲載の確認');
});

test('フッターのリンクは、指で押せる高さがある', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  const links = page.locator('.site-footer .footer-link, .site-footer .footer-legal-links a');
  const n = await links.count();
  expect(n).toBeGreaterThan(0);
  for (let i = 0; i < n; i++) {
    const box = await links.nth(i).boundingBox();
    if (!box) continue;
    expect(box.height, `${await links.nth(i).innerText()} が ${box.height}px`).toBeGreaterThanOrEqual(44);
  }
});

/*
  2026-12-22: 先生AI診断・プロYoga検定・ドリルで、狭い画面にすると
  見出しと説明文の列が0pxにつぶれていた（右のカードが最低280pxを取るため）。
  横スクロールは出ないので、幅の確認だけでは見つからなかった。
*/
for (const path of ['/teacher-diagnosis', '/pro-yoga', '/pro-yoga/drill']) {
  for (const width of [320, 360, 390, 768]) {
    test(`${path} の見出しの列は、幅${width}pxでもつぶれない`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(path);
      await page.waitForTimeout(600);
      const w = await page.locator('.federation-hero').first().evaluate((el) => {
        const t = el.querySelector('h1, h2, h3, p');
        return t ? t.getBoundingClientRect().width : 0;
      });
      expect(w, '見出しの列がつぶれている').toBeGreaterThan(width * 0.5);
    });
  }
}

/*
  2026-12-22: 先生AI診断の「この診断でわかること」のカードが、
  薄い金色の背景に白い文字で、ほぼ読めなかった（濃い色のヒーローから
  文字色の白を引き継いでいた）。背景と文字色の明るさの差を見張る。
*/
test('薄い金色のカードの文字は、背景とじゅうぶん明るさが違う', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/teacher-diagnosis');
  // 入れ物だけを見ると、中の段落が白いままでも通ってしまう。文字のある要素を1つずつ見る。
  const worst = await page.locator('.gold-accent').first().evaluate((card) => {
    const lum = (c: string) => {
      const [r, g, b] = c.match(/\d+/g)!.slice(0, 3).map((v) => {
        const x = Number(v) / 255;
        return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const bg = lum(getComputedStyle(card).backgroundColor);
    const ratio = (c: string) => {
      const a = lum(c);
      return (Math.max(a, bg) + 0.05) / (Math.min(a, bg) + 0.05);
    };
    const texts = [card, ...card.querySelectorAll('*')].filter(
      (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()),
    );
    let low = { ratio: 99, text: '' };
    for (const el of texts) {
      const r = ratio(getComputedStyle(el).color);
      if (r < low.ratio) low = { ratio: r, text: el.textContent!.trim().slice(0, 20) };
    }
    return low;
  });
  expect(worst.ratio, `読めない文字がある: ${worst.text}`).toBeGreaterThan(4.5);
});
