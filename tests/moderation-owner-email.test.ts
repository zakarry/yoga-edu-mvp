import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const page = readFileSync(new URL('src/components/ListingModerationPage.tsx', root), 'utf8');
const service = readFileSync(new URL('src/services/directoryService.ts', root), 'utf8');
const migDir = new URL('supabase/migrations/', root);
const sql = readdirSync(migDir)
  .sort()
  .filter((f) => readFileSync(new URL(f, migDir), 'utf8').includes('function public.listing_owner_emails'))
  .map((f) => readFileSync(new URL(f, migDir), 'utf8'))
  .pop();

/*
  2026-12-21: 連盟の正会員かどうかは STORES とメルマガ応援団で、どちらもメールで引く。
  掲載フォームの連絡先メールとログイン用メールは別のことがあり、片方しか見えないと
  会員なのに印を付け損ねる。ログイン用メールは auth.users にあり画面から読めないので、
  運営だけに絞った関数で渡す。
*/

test('ログイン用メールは、運営だけが読める', () => {
  assert.ok(sql, 'listing_owner_emails のマイグレーションが無い');
  assert.ok(sql!.includes('security definer'), 'security definer が無い');
  assert.ok(sql!.includes('if not public.is_listing_admin() then'), '運営の確認が無い');
  assert.ok(/raise exception 'forbidden'/.test(sql!), '運営以外を拒否していない');
  assert.ok(/revoke all on function public\.listing_owner_emails\(uuid\[\]\) from public, anon;/.test(sql!), 'anon から取り上げていない');
});

test('LINE登録の偽メールは返さない', () => {
  // line-<識別子>@lineauth.local は実在しない。名簿と突き合わせる役に立たず、
  // 本物と見分けがつかないと誤って印を外す。
  assert.ok(sql!.includes("when u.email like '%@lineauth.local' then null"), '偽メールを素通ししている');
  assert.ok(page.includes('LINE登録のため無し'), '画面が理由を出していない');
});

test('取得に失敗したときは、メール無しと取り違えない', () => {
  // null は「メールが無い（LINE登録）」。失敗を null にすると画面が嘘をつく。
  assert.ok(service.includes('if (error) return { emails, error: error.message };'), '失敗を失敗として返していない');
  assert.ok(page.includes("item.ownerEmail === undefined"), '取得できなかった場合を分けていない');
  assert.ok(page.includes('取得できませんでした'), '取得失敗の表示が無い');
  assert.ok(page.includes('owner.error || !item.profileId ? undefined'), '失敗時にundefinedにしていない');
});

test('画面は、両方のメールを並べて出す', () => {
  assert.ok(page.includes('掲載フォームのメール：'));
  assert.ok(page.includes('ログイン用メール：'));
  assert.ok(page.includes('renderOwnerEmail(item)'));
  assert.ok(service.includes('export async function fetchOwnerEmails'));
  assert.ok(service.includes("supabase.rpc('listing_owner_emails'"));
});
