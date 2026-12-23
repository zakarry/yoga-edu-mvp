/**
 * 第4段階A：掲載フォームの公開/非公開・確認画面・イベント詳細。
 *
 * 2026-12-23 に見つかった2つの不具合を見張る。
 *  - イベント詳細が「詳細情報は掲載準備中」を固定で出していて、入力された
 *    開催時刻・会場・参加費・申込URLが画面に出ず、誰も申し込めなかった。
 *  - クラブの代表者・連絡先が、公開の行から外されたあとどこにも保存されず、
 *    送信した時点で消えていた。イベントには運営用の連絡先欄が無かった。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { publicFormValues } from '../src/lib/listingPrivacy.ts';
import { formatEventTime } from '../src/lib/eventDisplay.ts';

const app = readFileSync('src/App.tsx', 'utf8');
const form = readFileSync('src/components/RegisterForm.tsx', 'utf8');
const svc = readFileSync('src/services/directoryService.ts', 'utf8');
const data = readFileSync('src/data.ts', 'utf8');

test('イベント詳細は、固定の「掲載準備中」を出さない', () => {
  // コメント以外に残っていないこと。
  const code = app.split('\n').filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*')).join('\n');
  assert.ok(!code.includes("'詳細情報は掲載準備中'"), '固定の文字が残っている');
  assert.ok(!/<span>詳細情報は掲載準備中<\/span>/.test(code), '固定の文字が残っている');
});

test('イベント詳細は、入力された値を読む', () => {
  // 2026-12-23（第4段階B）: 控え（payload）ではなく、本物の列から読むようにした。
  for (const col of ['place', 'start_time', 'end_time', 'price', 'capacity', 'apply_url']) {
    assert.ok(new RegExp(`event: '[^']*\\b${col}\\b`).test(svc), `${col} を読んでいない`);
  }
  for (const key of ['startTime', 'endTime', 'place', 'price', 'capacity', 'applyUrl', 'organizer', 'speakers']) {
    assert.ok(data.includes(`${key}?: string;`), `EventItem に ${key} が無い`);
  }
  assert.ok(!svc.includes('payload->formValues->>startTime'), '控えから読む古い書き方が残っている');
  assert.match(app, /detailItem\.place \|\| '未登録'/);
  assert.match(app, /detailItem\.applyUrl/);
  assert.match(app, /formatEventTime\(detailItem\)/);
});

test('イベントとクラブも、運営用の連絡先を保存する', () => {
  assert.match(app, /buildEventFromForm\(values\), contactFromForm\(values\)/);
  assert.match(app, /buildClubFromForm\(values\), contactFromForm\(values\)/);
  // 保存されない欄は置かない。オンラインURLとクラブの「連絡先」は外した。
  assert.ok(!app.includes("{ name: 'onlineUrl'"), 'オンラインURLの欄が残っている（保存先が無い）');
  assert.ok(!app.includes("{ name: 'contact', label: '連絡先'"), 'クラブの連絡先欄が残っている');
});

test('確認画面は、種別ごとの公開判断をそのまま使う', () => {
  assert.match(form, /publicFormValues\(listingType, values\)/);
  assert.match(form, /data-testid="listing-preview-public"/);
  assert.match(form, /data-testid="listing-preview-private"/);
  assert.match(form, /戻って直す/);
});

test('先生が活動名を書いたら、氏名は「サイトに出ない」側に入る', () => {
  // 確認画面はこの判断に乗っているので、判断そのものを押さえる。
  const withActivity = publicFormValues('teacher', { name: '大橋一陽', activityName: 'Kazu' });
  assert.equal(withActivity.name, undefined, '氏名が公開側に残っている');
  assert.equal(withActivity.activityName, 'Kazu');

  const withoutActivity = publicFormValues('teacher', { name: '大橋一陽', activityName: '' });
  assert.equal(withoutActivity.name, '大橋一陽', '活動名が空なら氏名が公開名');
});

test('連絡の入口が無い掲載には、画面で伝える（消さない・非公開にしない）', () => {
  assert.match(app, /data-testid="detail-no-contact"/);
  assert.match(app, /連絡先は未登録です/);
  assert.match(form, /data-testid="listing-preview-no-contact"/);
  // 既存の掲載を自動で消す・非公開にする処理を足していないこと。
  assert.ok(!/is_published:\s*false[^\n]*連絡/.test(app));
});

test('開催時刻は、開始だけ・終了だけでも出す', () => {
  assert.equal(formatEventTime({ startTime: '10:00', endTime: '11:30' }), '10:00 〜 11:30');
  assert.equal(formatEventTime({ startTime: '10:00' }), '10:00 〜');
  assert.equal(formatEventTime({ endTime: '11:30' }), '〜 11:30');
  assert.equal(formatEventTime({}), '未登録');
  assert.equal(formatEventTime({ startTime: '  ' }), '未登録');
});

test('受付状況とクラブの連絡先が、入力と表示にある', () => {
  // 入力欄（先生・スクール・クラブの3つ）
  assert.equal((app.match(/name: 'acceptingStatus'/g) ?? []).length, 3);
  // クラブの公開リンク
  const club = app.slice(app.indexOf('const clubSections'), app.indexOf('const PRACTICE'));
  for (const k of ['websiteUrl', 'snsUrl', 'bookingUrl']) {
    assert.ok(club.includes(`name: '${k}'`), `クラブに ${k} が無い`);
  }
  // 詳細画面：受付状況が出る。クラブにもリンクのボタンが出る。
  assert.match(app, /受付状況<\/strong>/);
  assert.match(app, /detailItem\.type === 'club'\n?\s*\? \[|'school' \|\| detailItem\.type === 'club'/);
});
