/** 2026-12-29: 呼吸検定と『呼吸の科学』の入口。公開の設定が無い本番では、何も変わらないこと。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { entrySearch, saleHref, saleState } from '../src/lib/saleEntry';
import { SALE_META, saleMetas } from '../src/lib/saleMeta';
import { forgetKentei, kenteiWaiting, mayLeave, rememberKentei } from '../src/lib/kenteiReturn';
import { buildEntryHtml, buildSitemap } from '../src/lib/entryHtml';
import { HOME_META, PAGE_META } from '../src/lib/pageMeta';

const OFF = { textbook: false, kentei: false, demo: false };
const LIVE = ['yogai.net', 'www.yogai.net', 'stupendous-capybara-4ddef2.netlify.app', 'yogai.zak25g.workers.dev'];
const read = (p: string) => readFileSync(p, 'utf8');

test('設定が無い本番では、印を付けても、前に見本を見ていても、何も出ない', () => {
  for (const h of LIVE) for (const q of ['', '?sale=demo', '?entry=kentei&sale=demo']) for (const kept of [false, true]) assert.deepEqual(saleState({}, h, q, kept), OFF, `${h}${q}`);
  assert.deepEqual(saleState({ textbook: 'off', kentei: 'off' }, 'yogai.net', ''), OFF);
});

test('検定だけを出す設定では、教科書への案内が切れるので、出さない。教科書だけなら、検定への案内は出ない', () => {
  assert.deepEqual(saleState({ kentei: 'on' }, 'yogai.net', ''), OFF);
  assert.deepEqual(saleState({ textbook: 'on' }, 'yogai.net', ''), { textbook: true, kentei: false, demo: false });
  assert.deepEqual(saleState({ textbook: 'on', kentei: 'on' }, 'yogai.net', '?sale=demo'), { textbook: true, kentei: true, demo: false }, '本番は、見本につながない');
  assert.deepEqual(saleState({}, '0a1b2c3d-yogai.zak25g.workers.dev', '?sale=demo'), { textbook: true, kentei: true, demo: true });
  assert.deepEqual(saleState({}, '0a1b2c3d-yogai.zak25g.workers.dev', ''), OFF, '確認用でも、印が無ければ本番と同じ');
});

test('アドレス：/kentei でも ?entry=kentei でも同じ画面。ほかのパスは触らない', () => {
  assert.equal(entrySearch('/kentei/', '?page=apply'), '?page=apply&entry=kentei');
  assert.equal(entrySearch('/textbook', ''), '?entry=textbook');
  for (const p of ['/', '/mudra', '/kentei/x', '/constructor']) assert.equal(new URLSearchParams(entrySearch(p, '')).get('entry'), null, p);
  assert.equal(saleHref(false, 'kentei', { page: 'apply' }), '/kentei?page=apply');
  assert.equal(saleHref(true, 'kentei', { page: 'apply' }), '/?entry=kentei&sale=demo&page=apply');
});

test('共有：最初のHTMLに、そのページの題名・説明・画像が入る。設定が無いビルドでは書き出さない', () => {
  assert.deepEqual(saleMetas({}), []);
  assert.deepEqual(saleMetas({ VITE_KENTEI: 'on' }), []);
  assert.deepEqual(saleMetas({ VITE_TEXTBOOK: 'on' }).map((m) => m.entry), ['textbook']);
  const both = saleMetas({ VITE_TEXTBOOK: 'on', VITE_KENTEI: 'on' });
  assert.deepEqual(both.map((m) => m.entry), ['textbook', 'kentei']);
  for (const m of both) {
    const html = buildEntryHtml(read('index.html'), m);
    for (const tag of [`<title>${m.title}</title>`, `og:title" content="${m.title}"`, `twitter:title" content="${m.title}"`, `og:description" content="${m.description}"`, `og:url" content="https://yogai.net/${m.entry}"`, `og:image" content="https://yogai.net/${m.image}"`, `twitter:image" content="https://yogai.net/${m.image}"`, `og:image:alt" content="${m.imageAlt}"`]) assert.ok(html.includes(tag), tag);
    assert.ok(!html.includes('og-image.jpg') && !html.includes('AI診断'), 'トップの情報が残っていない');
    assert.ok(m.title.length <= 40 && m.description.length <= 130, `${m.description.length}字`);
    for (const ng of [/円/, /株式会社/, /政府|公認|国家資格/, /治る|治す|改善|効果|効く/]) assert.ok(!ng.test(m.title + m.description + m.imageAlt), String(ng));
    const jpg = readFileSync(`src/assets/share/${m.image}`);
    assert.ok(jpg.length < 300_000 && jpg[0] === 0xff && jpg[1] === 0xd8);
  }
  assert.ok(!Object.hasOwn(PAGE_META, 'kentei') && !Object.hasOwn(PAGE_META, 'textbook'), '設定に関係なく出る一覧には入れない');
  assert.ok(!/kentei|textbook/.test(buildSitemap([HOME_META, ...Object.values(PAGE_META)], '2026-12-29')));
  assert.ok(buildEntryHtml(read('index.html'), PAGE_META.mudra).includes('og-image.jpg'), 'ほかの画面の画像は変えない');
});

test('旧教材：新しい教科書を出すときだけ、入口から外す。3か所とも', () => {
  const learn = read('src/components/LearnHubPage.tsx');
  assert.match(learn, /\{!SALE\.textbook && <>\s*<a [^\n]*yogaorg\.jp\/breathing\/[^\n]*\s*<a [^\n]*breathing-manager-ce[^\n]*\s*<\/>\}/);
  assert.match(read('src/components/SiteMapPage.tsx'), /SALE\.textbook \? \{[^}]*page: 'learn' \} : \{[^}]*breathing-manager-ce/);
  const app = read('src/App.tsx');
  assert.equal(app.split('https://yogaorg.jp/breathing/').length - 1, 1);
  assert.match(app, /if \(!SALE\.textbook\) \{ guardDictionary\('https:\/\/yogaorg\.jp\/breathing\/'/);
});

test('検定の案内は、学び・検定、教科書、専用ページだけ。ホーム、AI先生、診断、カルテには置かない', () => {
  for (const f of ['MyAITeacherPage', 'MyPage', 'DiagnosisForm', 'ResultPage', 'SiteMapPage']) assert.ok(!/toSale\(/.test(read(`src/components/${f}.tsx`)), f);
  const uses = [...read('src/App.tsx').matchAll(/toSale\('kentei'[^)]*\)/g)].map((m) => m[0]);
  assert.deepEqual(uses, ["toSale('kentei', { page: 'apply' })", "toSale('kentei', { page: 'tokusho' })"], 'ログイン後の戻り先と、特定商取引法の表示だけ');
  const reader = read('src/textbook/TextbookReader.tsx');
  assert.match(reader, /\{kentei && !next && <ToKentei \/>\}/, '最後の教材だけ');
  assert.equal(reader.split('<ToKentei />').length - 1, 2);
});

test('ログイン後の戻り先：アドレスは覚えない。30分で無効。パスワードを決め終わるまで移さない', () => {
  let kept: string | null = null;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: () => kept, setItem: (_: string, v: string) => { kept = v; }, removeItem: () => { kept = null; } } });
  rememberKentei();
  assert.match(kept!, /^\d+$/);
  assert.equal(kenteiWaiting(), true);
  assert.equal(kenteiWaiting(Date.now() + 31 * 60_000), false);
  for (const bad of ['https://example.com', '//evil.example', '', 'null', String(Date.now() + 60_000), '-1']) { kept = bad; assert.equal(kenteiWaiting(), false, bad); }
  rememberKentei(); forgetKentei(); assert.equal(kenteiWaiting(), false);
  assert.equal(mayLeave('SIGNED_IN', false), true);
  assert.equal(mayLeave('PASSWORD_RECOVERY', false), false);
  assert.equal(mayLeave('INITIAL_SESSION', true), false);
  assert.equal(mayLeave('USER_UPDATED', true), true);
  delete (globalThis as { localStorage?: Storage }).localStorage;
  assert.equal(kenteiWaiting(), false);
  assert.doesNotThrow(rememberKentei);
});
