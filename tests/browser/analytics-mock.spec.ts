import { test, expect, type Page } from '@playwright/test';

/*
  2026-12-26: 計測の模擬試験。Googleへの通信はすべて手前で止める（何も届かない）。
  データベースの返事も作り物なので、会員も掲載も増えない。
  測定IDを入れてビルドしたものにだけ使える。CIでは走らない。

    VITE_GA_MEASUREMENT_ID=... VITE_SUPABASE_URL=https://aaaaaaaaaaaaaaaaaaaa.supabase.co \
    VITE_SUPABASE_ANON_KEY=... npx vite build
    GA_MOCK=1 npx playwright test analytics-mock
*/
test.skip(!process.env.GA_MOCK, '測定IDを入れたビルドのときだけ走らせる');

const DB = 'https://aaaaaaaaaaaaaaaaaaaa.supabase.co';
const EMAIL = 'dummy@example.com';
const UID = '11111111-1111-4111-8111-111111111111';

type Opt = { existing?: boolean; createdAt?: string; listingFails?: boolean };

async function setup(page: Page, opt: Opt = {}) {
  const google: string[] = [];
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await page.context().route(/googletagmanager\.com|google-analytics\.com|doubleclick\.net/, (r) => {
    google.push(r.request().url());
    return r.fulfill({ contentType: 'text/javascript', body: '' });
  });
  const at = opt.createdAt ?? new Date().toISOString();
  const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: EMAIL, created_at: at, email_confirmed_at: at, app_metadata: { provider: 'email' }, user_metadata: {}, identities: [] };
  const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, exp })}.dummy`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'dummy', user };
  const inserts: string[] = [];
  await page.context().route(`${DB}/**`, (r) => {
    const q = r.request(); const u = new URL(q.url());
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 200, headers: cors });
    if (u.pathname === '/auth/v1/signup') return opt.existing ? json(422, { code: 'user_already_exists', error_code: 'user_already_exists', msg: 'exists' }) : json(200, session);
    if (u.pathname === '/auth/v1/token') return json(200, session);
    if (u.pathname === '/auth/v1/user') return json(200, user);
    const single = (q.headers()['accept'] ?? '').includes('vnd.pgrst.object');
    if (q.method() === 'POST' && u.pathname === '/rest/v1/teachers') {
      inserts.push(u.pathname);
      return opt.listingFails ? json(400, { message: 'dummy failure' }) : json(201, single ? { id: 'x1' } : [{ id: 'x1' }]);
    }
    if (u.pathname === '/rest/v1/user_consents') return json(200, single ? { id: 'c1' } : [{ id: 'c1' }]);
    return json(200, u.pathname.includes('/rpc/') ? true : single ? {} : []);
  });
  return { google, inserts };
}

const calls = (page: Page) => page.evaluate(() => ((window as unknown as { dataLayer?: ArrayLike<unknown>[] }).dataLayer ?? []).map((a) => Array.from(a)));
const events = async (page: Page) => (await calls(page)).filter((c) => c[0] === 'event').map((c) => String(c[1]));
const count = async (page: Page, name: string) => (await events(page)).filter((n) => n === name).length;
const agree = (page: Page) => page.getByRole('button', { name: '協力する' }).click();

async function signUp(page: Page) {
  await page.getByTestId('top-guest-register').click();
  await page.getByRole('button', { name: 'メールアドレスで続ける' }).click();
  await page.getByRole('button', { name: '新規登録', exact: true }).click();
  await page.getByPlaceholder('メールアドレス').fill(EMAIL);
  await page.getByPlaceholder('パスワード').fill('Dummy-only-1!');
  await page.locator('.auth-consent-checkbox').check();
  await page.getByRole('button', { name: 'アカウント作成' }).click();
}

test('協力する前は通信も目印も無い。広告用の保存は断る。試験の印が付く', async ({ page }) => {
  const { google } = await setup(page);
  await page.goto('/'); await page.waitForTimeout(1500);
  expect(google).toEqual([]);
  expect(await page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe('undefined');
  await agree(page); await page.waitForTimeout(800);
  expect(google.filter((u) => u.includes('/gtag/js')).length).toBe(1);
  const list = await calls(page);
  expect(list[0]).toEqual(['consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'granted' }]);
  expect(list.find((c) => c[0] === 'config')![2]).toMatchObject({ send_page_view: false, allow_google_signals: false, debug_mode: true });
});

test('止めたら以降は送らず、Cookieが消え、読み込み直しても通信しない', async ({ page }) => {
  const { google } = await setup(page);
  await page.goto('/'); await agree(page); await page.waitForTimeout(500);
  await page.evaluate(() => { document.cookie = '_ga=GA1.1.dummy; path=/'; document.cookie = '_ga_DUMMY=GS1.dummy; path=/'; });
  await page.getByRole('button', { name: 'アクセス解析の設定' }).click();
  await page.getByTestId('analytics-settings-toggle').uncheck();
  const before = (await events(page)).length;
  expect(await page.evaluate(() => document.cookie)).not.toContain('_ga');
  await page.evaluate(() => { history.pushState({}, '', '/mudra'); dispatchEvent(new PopStateEvent('popstate')); });
  await page.waitForTimeout(800);
  expect((await events(page)).length).toBe(before);
  google.length = 0;
  await page.goto('/diagnosis'); await page.waitForTimeout(1500);
  expect(google).toEqual([]);
  expect(await events(page)).toEqual([]);
});

test('会員登録は、成り立ったときに1回だけ。読み込み直しても増えない', async ({ page }) => {
  await setup(page);
  await page.goto('/'); await agree(page);
  await signUp(page);
  await expect.poll(() => count(page, 'sign_up')).toBe(1);
  await page.waitForTimeout(1500);
  expect(await count(page, 'sign_up')).toBe(1);
  const c = (await calls(page)).find((x) => x[1] === 'sign_up')!;
  expect(c[2]).toEqual({ method: 'email', debug_mode: true });
  expect(JSON.stringify(await calls(page))).not.toMatch(new RegExp(`${EMAIL}|${UID}|dummy@`));
  await page.reload(); await page.waitForTimeout(2500);
  expect(await count(page, 'sign_up')).toBe(0);
});

test('登録済みのアドレスで登録を押しても、数えない', async ({ page }) => {
  await setup(page, { existing: true });
  await page.goto('/'); await agree(page);
  await signUp(page);
  await expect(page.getByText('ご登録を受け付けました')).toBeVisible();
  await page.waitForTimeout(1500);
  expect(await count(page, 'sign_up')).toBe(0);
});

test('前からの会員がログインしても、登録とは数えない', async ({ page }) => {
  await setup(page, { createdAt: '2026-10-01T00:00:00Z' });
  await page.goto('/'); await agree(page);
  await signUp(page); // 返事の会員が「10月に登録した人」になる
  await page.waitForTimeout(2500);
  expect(await count(page, 'sign_up')).toBe(0);
});

for (const fails of [false, true]) {
  test(fails ? '掲載の保存に失敗したら、数えない' : '掲載は、保存できたときに1回だけ数える', async ({ page }) => {
    const { inserts } = await setup(page, { createdAt: '2026-10-01T00:00:00Z', listingFails: fails });
    await page.goto('/'); await agree(page); await signUp(page); await page.waitForTimeout(2000);
    await page.goto('/?entry=listing'); await page.waitForTimeout(1500);
    await page.getByRole('button', { name: '先生として登録' }).click();
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      for (const el of Array.from(document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('form :is(input,textarea,select)[required]'))) {
        if (el instanceof HTMLInputElement && el.type === 'checkbox') { if (!el.checked) el.click(); continue; }
        const v = el instanceof HTMLSelectElement ? Array.from(el.options).find((o) => o.value)?.value ?? '' : el.type === 'email' ? 'dummy@example.com' : el.type === 'url' ? 'https://example.com' : el.type === 'tel' ? '0300000000' : '試験用の架空の内容';
        const proto = el instanceof HTMLSelectElement ? HTMLSelectElement : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement : HTMLInputElement;
        Object.getOwnPropertyDescriptor(proto.prototype, 'value')!.set!.call(el, v);
        el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
      }
    });
    await page.getByRole('button', { name: '確認する' }).click();
    await expect(page.getByTestId('listing-preview-public')).toBeVisible();
    expect(await count(page, 'listing_submit')).toBe(0);
    await page.getByRole('button', { name: /この内容で/ }).dblclick();
    await expect.poll(() => inserts.length).toBeGreaterThan(0);
    await page.waitForTimeout(1500);
    expect(inserts.length).toBe(1);
    expect(await count(page, 'listing_submit')).toBe(fails ? 0 : 1);
    const all = JSON.stringify(await calls(page));
    expect(all).not.toMatch(/dummy@example|試験用の架空|0300000000/);
  });
}

test('画面の表示は、移動・戻る・進む・再読み込み・直リンク・再訪のどれでも1件ずつ', async ({ page, context }) => {
  await setup(page);
  await page.goto('/'); await agree(page); await page.waitForTimeout(800);
  const views = async (p: Page) => (await calls(p)).filter((c) => c[1] === 'page_view').map((c) => (c[2] as { page_key: string }).page_key);
  expect(await views(page)).toEqual(['home']);
  await page.getByRole('button', { name: '学び・検定', exact: true }).last().click(); await page.waitForTimeout(800);
  expect(await views(page)).toEqual(['home', 'learn']);
  await page.goBack(); await page.waitForTimeout(800);
  expect(await views(page)).toEqual(['home', 'learn', 'home']);
  await page.goForward(); await page.waitForTimeout(800);
  expect(await views(page)).toEqual(['home', 'learn', 'home', 'learn']);
  await page.reload(); await page.waitForTimeout(1500);
  expect(await views(page)).toEqual(['learn']);
  await page.goto('/mudra?utm_source=instagram&utm_term=x&gclid=x&email=dummy@example.com'); await page.waitForTimeout(1500);
  expect(await views(page)).toEqual(['mudra']); // トップの分が混ざらない
  expect(JSON.stringify(await calls(page))).not.toMatch(/dummy@example|gclid|utm_term/);
  const again = await context.newPage();
  await again.goto('/learn'); await again.waitForTimeout(1500);
  expect(await views(again)).toEqual(['learn']);
});

test('試験の印は全部のイベントに付く。本番のアドレスでは1つも付かない', async ({ page, baseURL }) => {
  await setup(page);
  await page.goto('/diagnosis'); await agree(page); await page.waitForTimeout(800);
  const ev = (await calls(page)).filter((c) => c[0] === 'event');
  expect(ev.length).toBeGreaterThan(1);
  for (const c of ev) expect(c[2]).toMatchObject({ debug_mode: true });
  const order = (await calls(page)).map((c) => c[0]);
  expect(order.slice(0, 4)).toEqual(['consent', 'set', 'js', 'config']);

  // yogai.net のアドレスで、手元のビルドを開く（本物の本番へは通信しない）。
  await page.context().route('https://yogai.net/**', async (r) => {
    const u = new URL(r.request().url());
    const res = await fetch(baseURL + u.pathname + u.search);
    await r.fulfill({ status: res.status, contentType: res.headers.get('content-type') ?? 'text/plain', body: Buffer.from(await res.arrayBuffer()) });
  });
  const prod = await page.context().newPage();
  await prod.goto('https://yogai.net/diagnosis'); await agree(prod); await prod.waitForTimeout(800);
  expect(await prod.evaluate(() => location.hostname)).toBe('yogai.net');
  expect((await events(prod)).length).toBeGreaterThan(1);
  expect(JSON.stringify(await calls(prod))).not.toContain('debug');
});

test('診断の結果の画面は「ホーム」に混ぜない。答えも送らない', async ({ page }) => {
  await setup(page);
  await page.goto('/diagnosis'); await agree(page);
  await page.getByRole('button', { name: '腰痛改善', exact: true }).click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.waitForTimeout(1000);
  const list = await calls(page);
  const views = list.filter((c) => c[1] === 'page_view').map((c) => (c[2] as { page_key: string }).page_key);
  expect(views).toEqual(['diagnosis', 'result']);
  const lastSet = list.filter((c) => c[0] === 'set').at(-1)![1] as { page_location: string; page_title: string };
  expect(new URL(lastSet.page_location).pathname).toBe('/other');
  expect(lastSet.page_title).toBe('診断の結果｜Yoga AI');
  expect(await count(page, 'diagnosis_complete')).toBe(1);
  expect(JSON.stringify(list)).not.toContain('腰痛');
});
