import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ENTRY_VALUES, PAGE_TITLES, SECTION_VALUES } from '../src/lib/analyticsCodes.ts';
import { MUDRAS } from '../src/data/mudras.ts';
import { SPORTS_YOGA_PAGES } from '../src/data/sportsYoga.ts';
import {
  ALLOWED_PARAMS,
  DB_METRICS,
  GA_EVENTS,
  isValidMeasurementId,
  safePageLocation,
  safeReferrer,
  sanitizeParams,
} from '../src/lib/analyticsEvents.ts';

/*
  2026-12-25: 利用状況の計測を入れたときの守り。

  一番こわいのは、個人に関わる値がうっかりGoogleへ送られること。
  「気をつける」では防げないので、通してよい名前を決めて、それ以外は捨てる形にした。
  ここはその関所が開いていないことを確かめる。
*/

const src = readFileSync(new URL('../src/lib/analytics.ts', import.meta.url), 'utf8');

test('決めた名前以外は、値を渡しても捨てる', () => {
  const out = sanitizeParams({
    page_key: 'diagnosis',
    // 以下はすべて捨てられること
    email: 'a@example.com',
    name: '大橋 一陽',
    phone: '090-0000-0000',
    user_id: '11111111-1111-1111-1111-111111111111',
    answers: '腰が痛い',
    condition: '通院中',
    note: '自由記述',
    message: 'AI先生との会話',
    karte: 'カルテの中身',
  });
  assert.deepEqual(out, { page_key: 'diagnosis' });
});

test('氏名・メール・健康情報の名前は、そもそも許可リストに無い', () => {
  for (const ng of ['email', 'mail', 'name', 'phone', 'tel', 'address', 'user_id', 'uid',
    'answers', 'answers_json', 'condition', 'health', 'note', 'message', 'karte', 'birthday']) {
    assert.equal(ALLOWED_PARAMS.has(ng), false, `${ng} が許可リストに入っている`);
  }
});

test('許可した名前でも、形が違う値は落とす', () => {
  const out = sanitizeParams({
    page_key: '', // 空文字は落とす
    step: Number.NaN, // 数でない数は落とす
    duration_sec: 12,
    listing_type: 'teacher',
    diagnosis_type: { a: 1 } as unknown as string, // 物は落とす
  });
  assert.deepEqual(out, { duration_sec: 12, listing_type: 'teacher' });
});

test('名前が合っていても、決めた値でなければ落とす', () => {
  assert.deepEqual(sanitizeParams({
    page_key: 'depression', page_title: '大橋さんのカルテ', listing_type: '09012345678',
    diagnosis_type: 'insomnia', practice_type: 'mental_health', drill_id: 'user123',
    method: 'a@example.com', outcome: 'diabetes', duration_sec: 9012345678, step: 1.5,
    page_location: 'https://yogai.net/?email=a@example.com',
  }), {});
});

test('診断結果の分類名は送れない', () => {
  assert.equal(ALLOWED_PARAMS.has('result_type'), false);
});

test('params が無くても落ちない', () => {
  assert.deepEqual(sanitizeParams(), {});
  assert.deepEqual(sanitizeParams(undefined), {});
});

test('測定IDは G- で始まる形だけを受け付ける', () => {
  assert.equal(isValidMeasurementId('G-ABC123XYZ'), true);
  assert.equal(isValidMeasurementId(' G-ABC123XYZ '), true, '前後の空白は許す');
  assert.equal(isValidMeasurementId(''), false);
  assert.equal(isValidMeasurementId(undefined), false);
  assert.equal(isValidMeasurementId('UA-12345-1'), false, '旧形式は受け付けない');
  assert.equal(isValidMeasurementId('GTM-ABCDE'), false, 'GTMは別物');
  assert.equal(isValidMeasurementId('G-abc'), false, '短すぎる・小文字');
});

test('測定IDが無ければ、スクリプトを読み込まない作りになっている', () => {
  // 測定IDが無ければ initAnalytics は何もせずに戻る。
  assert.match(src, /if \(!isAnalyticsConfigured \|\| started\) return;/);
  // 送信側は canSend() を通す。canSend は測定IDの有無と利用者のON/OFFの両方を見る。
  assert.match(src, /function canSend\(\): boolean \{[\s\S]{0,160}isAnalyticsConfigured[\s\S]{0,60}isAnalyticsAllowed\(\)/);
  assert.match(src, /function sendCurrentPage[\s\S]{0,120}!canSend\(\) \|\| !window\.gtag\) return;/);
  assert.match(src, /export function trackEvent[\s\S]{0,200}if \(!canSend\(\) \|\| !window\.gtag\) return false;/);
});

test('画面表示の二重計測を止めている', () => {
  // GA4の自動送信を切り、こちらから1回だけ送る。
  assert.match(src, /send_page_view:\s*false/);
  // 読み込みは1回きり（started で止める）。
  assert.match(src, /let started = false;/);
  assert.match(src, /started = true;/);
});

test('利用者IDをGA4に設定していない', () => {
  assert.equal(/user_id\s*:/.test(src), false, 'GA4に user_id を渡している');
  assert.equal(/setUserId|set\('user_id'/.test(src), false);
});

test('広告用の追跡機能は既定で切っている', () => {
  assert.match(src, /allow_google_signals:\s*false/);
  assert.match(src, /allow_ad_personalization_signals:\s*false/);
});

test('送るイベントと、DBで数えるものが分かれている', () => {
  // 依頼の14項目が名前として定義されていること。
  for (const name of ['diagnosis_start', 'diagnosis_complete', 'sign_up', 'login',
    'practice_start', 'practice_complete', 'practice_abandon', 'ai_teacher_start',
    'karte_view', 'teacher_search', 'teacher_profile_view', 'contact_outbound',
    'my_teacher_add', 'listing_start', 'listing_submit', 'drill_start', 'drill_complete',
    'exam_outbound']) {
    assert.ok(Object.values(GA_EVENTS).includes(name as never), `${name} が無い`);
  }
  // 中身まで見たいものは、GA4ではなくDBで数える。
  assert.ok(Object.keys(DB_METRICS).includes('diagnoses'));
  assert.ok(Object.keys(DB_METRICS).includes('practice_logs'));
  assert.ok(Object.keys(DB_METRICS).includes('ai_teacher'));
});

test('イベント名が重複していない', () => {
  const names = Object.values(GA_EVENTS);
  assert.equal(new Set(names).size, names.length);
});

/*
  2026-12-25 追記: gtag は page_location と page_referrer を自動で付ける。
  こちらが渡さなくても、そのときのURLと参照元がまるごと送られる。
  許可リストは「こちらが渡す値」しか見ないので、ここが素通りになっていた。
  Googleも「URLパスとパラメータのいずれにも個人情報が含まれていないことを
  確認してください」と求めている。送るURLはこちらで組み立て直す。
*/

test('URLは、決めたクエリ以外を落とす', () => {
  const got = safePageLocation(
    'https://yogai.net/diagnosis?utm_source=google&utm_medium=cpc&email=a@example.com&token=abc123&q=腰が痛い',
  );
  assert.equal(got, 'https://yogai.net/diagnosis?utm_source=google&utm_medium=cpc');
});

test('URLのフラグメント（#以降）を落とす', () => {
  assert.equal(safePageLocation('https://yogai.net/mudra#a@example.com'), 'https://yogai.net/mudra');
});

test('形が英数字でも、登録の無い値は元の文字を送らない', () => {
  const got = new URL(safePageLocation('https://yogai.net/?entry=diabetes&section=mental_health'
    + '&utm_source=09012345678&utm_medium=pain&utm_campaign=depression&utm_content=insomnia')).searchParams;
  assert.equal(got.has('entry'), false);
  assert.equal(got.has('section'), false);
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content']) assert.equal(got.get(k), 'unregistered');
});

test('utm_term と gclid は送らない', () => {
  assert.equal(safePageLocation('https://yogai.net/?utm_term=insomnia&gclid=Cj0abc'), 'https://yogai.net/');
});

test('登録した管理コードは通す', () => {
  const url = 'https://yogai.net/diagnosis?utm_source=instagram&utm_medium=paid_social&utm_campaign=iyd2027&utm_content=a1';
  assert.equal(safePageLocation(url), url);
});

test('知らないパスは /other にする', () => {
  assert.equal(safePageLocation('https://yogai.net/a@example.com'), 'https://yogai.net/other');
  assert.equal(safePageLocation('https://yogai.net/sacred/kudaka-island'), 'https://yogai.net/sacred/kudaka-island');
});

test('このサイトの画面名（entry・section）は残す', () => {
  const got = new URL(safePageLocation('https://yogai.net/?entry=sports&section=soccer')).searchParams;
  assert.equal(got.get('entry'), 'sports');
  assert.equal(got.get('section'), 'soccer');
});

test('許可する画面名・項目名・題名が、実際のサイトと一致している', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const map = app.slice(app.indexOf('const ENTRY_PAGE_MAP'), app.indexOf('const PAGE_ENTRY_KEY'));
  const keys = [...map.matchAll(/^  '?([a-z/-]+)'?: '/gm)].map((m) => m[1]);
  assert.deepEqual([...ENTRY_VALUES].sort(), keys.sort());
  assert.deepEqual([...SECTION_VALUES].sort(),
    [...SPORTS_YOGA_PAGES.map((p) => p.id), ...MUDRAS.map((m) => m.id)].sort());
  assert.ok(PAGE_TITLES.size > 20);
});

test('gtag には配列ではなく arguments を積む', () => {
  // 配列を積むと gtag.js が命令として読まず、何も記録されない。
  assert.match(src, /dataLayer!\.push\(arguments\)/);
  assert.doesNotMatch(src, /dataLayer!\.push\(args\)/);
});

test('壊れたURLでも落ちない', () => {
  assert.equal(safePageLocation('ちがう'), '');
  assert.equal(safePageLocation(''), '');
});

test('参照元は、どこのサイトから来たかだけにする', () => {
  // 受信箱や検索結果のURLには個人情報が入りうるので、パスとクエリを落とす。
  assert.equal(safeReferrer('https://mail.google.com/mail/u/0/#inbox/abc'), 'https://mail.google.com');
  assert.equal(safeReferrer('https://www.google.com/search?q=' + encodeURIComponent('腰痛 ヨガ')), 'https://www.google.com');
  assert.equal(safeReferrer(''), '');
  assert.equal(safeReferrer('ちがう'), '');
});

test('gtagが自動で付ける値を、こちらで差し替えている', () => {
  // config と set の両方で page_location を渡していること。
  assert.match(src, /function safeContext\(\)/);
  assert.match(src, /page_location: safePageLocation\(window\.location\.href\)/);
  assert.match(src, /gtag\('set', safeContext\(\)\)/);
  assert.match(src, /\.\.\.safeContext\(\),/);
});

test('拡張計測機能の注意が、コードに書かれている', () => {
  // send_page_view: false だけでは履歴変更のpage_viewが止まらない。
  // 管理画面側の設定が要ることを、コードを読む人に伝える。
  assert.match(src, /拡張計測機能/);
  assert.match(src, /ブラウザの履歴イベントに基づくページの変更/);
});

test('会員登録は、できたばかりの会員を1回だけ数える。登録済みの人のログインは数えない', async () => {
  const { freshSignUp } = await import('../src/lib/signUpEvent.ts');
  const now = Date.parse('2026-12-26T00:05:00Z');
  const at = '2026-12-26T00:00:00Z';
  const line = { created_at: at, email_confirmed_at: at, app_metadata: { provider: 'email' }, user_metadata: { provider: 'line' } };
  const first = freshSignUp(line, now, null);
  assert.equal(first?.method, 'line');
  assert.equal(freshSignUp(line, now, first!.mark), null); // 再読み込み・別の画面
  assert.equal(freshSignUp({ created_at: at, app_metadata: { provider: 'google' } }, now, null)?.method, 'google');
  assert.equal(freshSignUp({ created_at: at, app_metadata: { provider: 'email' } }, now, null)?.method, 'email');
  assert.equal(freshSignUp({ created_at: '2026-10-01T00:00:00Z', email_confirmed_at: '2026-10-01T00:00:00Z' }, now, null), null); // 既存会員
  assert.equal(freshSignUp({ created_at: '2026-12-20T00:00:00Z', email_confirmed_at: at }, now, null)?.method, 'email'); // 後から確認が済んだ
  assert.equal(freshSignUp(null, now, null), null);
});

test('登録ボタンを押しただけの場所では、登録を数えない', () => {
  const panel = readFileSync(new URL('../src/components/AuthPanel.tsx', import.meta.url), 'utf8');
  assert.ok(!/trackEvent|trackSignUp\(/.test(panel));
});

test('本番のアドレス以外からの送信には、必ず試験の印を付ける', () => {
  assert.match(src, /isProductionHost\(window\.location\.hostname\) \? \{\} : \{ debug_mode: true \}/);
  // 印は config では効かない。イベントを送る2か所の両方に付いていること。
  assert.equal(src.match(/window\.gtag\('event',[^;]*\.\.\.debugMark\(\) \}\);/g)?.length, 2);
  // 安全な値は、タグが動き出す前に set で渡す。
  assert.ok(src.indexOf("gtag('set', settings)") < src.indexOf("gtag('js', new Date())"));
  assert.ok(!/debug_mode: false/.test(src));
  assert.match(src, /host === 'yogai\.net' \|\| host === 'www\.yogai\.net'/);
});
