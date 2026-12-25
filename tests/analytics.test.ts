import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  ALLOWED_PARAMS,
  DB_METRICS,
  GA_EVENTS,
  isValidMeasurementId,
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

test('長い文字列は100字で切る', () => {
  const out = sanitizeParams({ page_title: 'あ'.repeat(300) });
  assert.equal((out.page_title as string).length, 100);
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
  // isAnalyticsEnabled が false のとき、initAnalytics は何もせずに戻る。
  assert.match(src, /if \(!isAnalyticsEnabled \|\| started\) return;/);
  // 送信側も同じ条件で止める。
  assert.match(src, /export function trackPageView[\s\S]{0,200}if \(!isAnalyticsEnabled \|\| !window\.gtag\) return;/);
  assert.match(src, /export function trackEvent[\s\S]{0,200}if \(!isAnalyticsEnabled \|\| !window\.gtag\) return;/);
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
