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
