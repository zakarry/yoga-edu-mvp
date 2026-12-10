import { test, expect, type Page } from '@playwright/test';
import { SCREENS, installAudioSpy, soundEvents } from './guard-helpers';

// The sports pages share one component, so one of them stands for all ten; this keeps CI short.
const CRAWL = SCREENS.filter((s) => !s.name.startsWith('目的別ヨガ:') || s.name === '目的別ヨガ:soccer');

// Buttons that correctly change nothing on that screen.
const EXPECTED_NO_CHANGE: Record<string, string[]> = {
  // Already on this screen (the logo and the current bottom-nav tab).
  'ホーム': ['🏠ホーム', 'Yoga AIYoga Organization of Japan',
    // Map filters: with no listings published yet, every filter shows the same empty map.
    'すべて', '先生', 'スクール', 'イベント', 'ヨガクラブ'],
  '探す': ['🔍探す'],
  'カルテ': ['📋カルテ'],
  // Already on AI先生 / its first step. 「今日のプログラムを生成する」 waits for AI先生's memory, which the
  // local test build (no Supabase) cannot load; the production check (prod-smoke) covers it with a real backend.
  'AI先生': ['🧘AI先生', '今日のヨガ', 'Home', '今日のプログラムを生成する'],
  // The chip of the sport already shown.
  '目的別ヨガ:soccer': ['サッカー'],
};
// The local test build has no Supabase keys; that message is expected there and nowhere else.
const EXPECTED_ERRORS = [/Supabase is not configured/];

// Every button a visitor can press must do something: move to another screen, change what is shown,
// open something, or start a sound. Owner report 2026-12-09: AI先生 buttons did nothing when pressed.
// Buttons that change nothing visible on purpose are listed here with the reason.
const IGNORE: RegExp[] = [
  /^(キーボード ショートカット|地図データ|地図を表示|航空写真を表示|ズームイン|ズームアウト|地図のカメラ操作|全画面表示|Map camera controls)/,
  /クリックすると、メートル単位とヤードポンド単位が切り替わります/,
];

async function snapshot(page: Page) {
  return page.evaluate(() => ({
    url: location.href,
    text: document.body.innerText.length + ':' + document.body.innerText.slice(0, 4000),
    expanded: [...document.querySelectorAll('[aria-expanded],[aria-pressed],[aria-checked],[aria-selected]')].map((e) => e.getAttribute('aria-expanded') ?? e.getAttribute('aria-pressed') ?? e.getAttribute('aria-checked') ?? e.getAttribute('aria-selected')).join(','),
    scroll: Math.round(window.scrollY),
  }));
}

async function visibleButtonLabels(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const b of document.querySelectorAll('button')) {
      const el = b as HTMLButtonElement;
      if (el.disabled) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0 || getComputedStyle(el).visibility === 'hidden') continue;
      const label = (el.getAttribute('aria-label') || el.textContent || '').replace(/\\s+/g, ' ').trim();
      if (!label || seen.has(label)) continue;
      seen.add(label);
      out.push(label);
    }
    return out;
  });
}

for (const screen of CRAWL) {
  test(`押して何も起きないボタンがない: ${screen.name}`, async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => { if (!EXPECTED_ERRORS.some((re) => re.test(e.message))) errors.push(e.message); });
    await installAudioSpy(page);
    // Count window.open (external pages such as 連盟について) directly, instead of racing for the new tab.
    await page.addInitScript(() => {
      const w = window as unknown as { __opened: number };
      w.__opened = 0;
      const open = window.open.bind(window);
      window.open = (...args: Parameters<typeof window.open>) => { w.__opened++; return open(...args); };
    });
    await page.goto(screen.url);
    await page.waitForTimeout(1200);
    const labels = (await visibleButtonLabels(page)).filter((l) => !IGNORE.some((re) => re.test(l)) && !(EXPECTED_NO_CHANGE[screen.name] ?? []).includes(l));
    const dead: string[] = [];
    for (const label of labels) {
      await page.goto(screen.url);
      await page.waitForTimeout(500);
      const button = page.locator('button').filter({ hasText: label }).first();
      const byAria = page.locator(`button[aria-label="${label.replace(/"/g, '\\"')}"]`).first();
      const target = (await button.count()) > 0 ? button : byAria;
      if ((await target.count()) === 0 || !(await target.isVisible()) || (await target.isDisabled())) continue;
      const before = await snapshot(page);
      const soundBefore = (await soundEvents(page)).length;
      await target.scrollIntoViewIfNeeded().catch(() => {});
      const beforeScrolled = await snapshot(page);
      await target.click({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(700);
      const after = await snapshot(page);
      const changed = after.url !== before.url || after.text !== beforeScrolled.text || after.expanded !== beforeScrolled.expanded
        || Math.abs(after.scroll - beforeScrolled.scroll) > 40 || (await soundEvents(page)).length > soundBefore
        || (await page.evaluate(() => (window as unknown as { __opened: number }).__opened)) > 0;
      if (!changed) dead.push(label);
    }
    expect(errors, 'ページのエラー').toEqual([]);
    expect(dead, '押しても何も変わらないボタン').toEqual([]);
  });
}
