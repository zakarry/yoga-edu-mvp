import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const svc = readFileSync(new URL('../src/services/directoryService.ts', import.meta.url), 'utf8');
const page = readFileSync(new URL('../src/components/ListingModerationPage.tsx', import.meta.url), 'utf8');

// 2026-12-20: 管理画面は公開することしかできず、申請した先生に連絡が取れなかった。
// 公開を下げる手段も、却下の手段も無かった。

test('申請を読むときに、連絡先も一緒に読む', () => {
  assert.ok(svc.includes("from('listing_contacts')"), '連絡先を読む');
  assert.ok(svc.includes("select('listing_id, contact_email, contact_phone, representative_name')"));
  assert.ok(svc.includes('contact?: ListingContact'), '掲載に連絡先が付く');
});

test('公開を下げられる（行は残す）', () => {
  const fn = svc.slice(svc.indexOf('export async function unpublishListing'));
  assert.ok(fn.includes('update({ is_published: false })'), '公開フラグを戻すだけ');
  assert.ok(!fn.slice(0, fn.indexOf('}')).includes('.delete()'), '行は消さない');
});

test('削除は、掲載の行を消す（連絡先はDBのトリガーが消す）', () => {
  const fn = svc.slice(svc.indexOf('export async function deleteListing'), svc.indexOf('export async function deleteListing') + 400);
  assert.ok(fn.includes('.delete()'));
  assert.ok(fn.includes("eq('id', id)"));
});

test('連絡先は、運営だけのものだと画面に書く', () => {
  assert.ok(page.includes('連絡先（運営のみ・掲載には出ません）'));
});

test('削除の前に、確認を一段入れる', () => {
  assert.ok(page.includes('confirmDelete'), '確認の状態を持つ');
  assert.ok(page.includes('本当に削除する（戻せません）'), '二度目の操作で消す');
  assert.ok(page.includes('公開をやめたいだけなら「公開を下げる」を使ってください'), '軽いほうの手段を案内する');
  // 一度押しただけで消えないこと
  const firstButton = page.slice(page.indexOf("setConfirmDelete(item.id)"));
  assert.ok(!firstButton.slice(0, 120).includes('deleteListing'));
});

test('公開中の掲載も一覧に出す', () => {
  assert.ok(svc.includes('export async function fetchPublishedListings'));
  assert.ok(page.includes('listing-moderation-live-list'));
});

// 2026-12-20（続き）: 保存できていないのにフォームが「内容を送りました」と出していた。
// 実際、メール欄が空で保存は止まり、本番のDBには1件も入っていなかった。

const regForm = readFileSync(new URL('../src/components/RegisterForm.tsx', import.meta.url), 'utf8');
const appSrc = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('フォームは自分で「送りました」と言わない', () => {
  assert.ok(!regForm.includes('<strong>内容を送りました</strong>'), 'フォーム自身は成否を知らない');
  assert.ok(!regForm.includes('setSubmitted'), '送信しただけで成功扱いにしない');
});

test('保存できなかった理由を、送信ボタンのそばに出す', () => {
  assert.match(regForm, /errorMessage \&\& <p className="form-error" role="alert">/);
  const count = (appSrc.match(/errorMessage=\{listingSubmit\.state === 'error'/g) ?? []).length;
  assert.equal(count, 4, '4種類の登録フォームすべてに渡す');
});

test('運営への連絡メールは、空のまま送れない', () => {
  // 2026-12-23: イベントとクラブにも足した。それまで運営用の連絡先欄が無く、
  //   クラブの「連絡先」は送信した時点で消えていた（どこにも保存していなかった）。
  const required = (appSrc.match(/name: 'contactEmail'[^}]*required: true/g) ?? []).length;
  assert.equal(required, 4, '先生・スクール・イベント・クラブ');
  assert.match(regForm, /type=\{field\.type === 'number'[\s\S]{0,200}required=\{field\.required\}/);
});

// 2026-12-20（続き）: 掲載が1件公開された途端、掲載の入口が消えた。

test('掲載の入口は、件数に関係なく出す', () => {
  const src = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const entry = src.indexOf('data-testid="search-listing-entry"');
  const guard = src.indexOf('{allItems.length > 0 && (<>');
  assert.ok(entry > 0, '入口がある');
  assert.ok(entry < guard, '「掲載があるとき」の囲いの外にある');
  // 空のときの枠にあった重複ボタンは外した
  assert.ok(!src.includes('先生・スクールの方：掲載する'));
});

test('掲載を持っている人も、別の掲載を登録できる', () => {
  const mine = readFileSync(new URL('../src/components/MyListingsSection.tsx', import.meta.url), 'utf8');
  assert.ok(mine.includes('別の掲載を登録する'));
});
