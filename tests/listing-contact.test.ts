import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const svc = readFileSync(new URL('../src/services/directoryService.ts', import.meta.url), 'utf8');
const sql = readFileSync(new URL('../supabase/migrations/20261219230000_listing_links_and_contacts.sql', import.meta.url), 'utf8');

// 2026-12-19: スクール登録は所在地・代表者名・連絡先・Webサイト・SNSを入力させていたのに、
// どれも保存していなかった。先生にはURL欄もSNS欄も無かった。
test('入力させた欄は、保存に通す', () => {
  assert.match(svc, /address: item\.address \?\? null,\s*\n\s*website_url: item\.websiteUrl \?\? null,\s*\n\s*sns_url: item\.snsUrl \?\? null,\s*\n\s*booking_url: item\.bookingUrl \?\? null,/);
  assert.match(app, /websiteUrl: asString\(values\.website\) \|\| undefined/, 'スクールのWebサイト');
  assert.match(app, /websiteUrl: asString\(values\.websiteUrl\) \|\| undefined/, '先生のWebサイト');
});

test('読み出しにも、公開する欄を含める', () => {
  assert.match(svc, /pro_yoga_status, beginner_friendly, website_url, sns_url, booking_url, is_published/);
  assert.match(svc, /website_url, sns_url, booking_url, address, is_published/);
});

// メールと電話は公開しない。RLSは行単位なので、公開掲載と同じ行には置けない。
test('連絡先は別の表に入れる。掲載の行には入れない', () => {
  assert.match(sql, /create table if not exists public\.listing_contacts/);
  assert.match(sql, /alter table public\.listing_contacts enable row level security/);
  // listing_contacts のポリシーは、すべて authenticated 限定。anon には開けない。
  const policies = [...sql.matchAll(/create policy[\s\S]*?on public\.listing_contacts[\s\S]*?;/g)].map((m) => m[0]);
  assert.ok(policies.length >= 4, `ポリシーが足りない: ${policies.length}`);
  for (const policy of policies) {
    assert.ok(policy.includes('to authenticated'), policy.slice(0, 60));
    assert.ok(!policy.includes('to anon'), policy.slice(0, 60));
  }
  assert.match(sql, /using \(profile_id = auth\.uid\(\)\)/);
  assert.match(sql, /using \(is_listing_admin\(\)\)/);
  // ALTER TABLE の文だけを取り出して調べる（CREATE TABLE 側には当然ある）。
  const alters = [...sql.matchAll(/alter table public\.(?:teachers|schools)[\s\S]*?;/g)].map((m) => m[0]).join('\n');
  assert.ok(alters.includes('website_url'), 'ALTER文を取り出せていない');
  for (const col of ['contact_email', 'contact_phone', 'representative_name']) {
    assert.ok(!alters.includes(col), `${col} を掲載の表に足してはいけない`);
  }
});

test('連絡先は listing_contacts にだけ書く', () => {
  assert.match(svc, /from\('listing_contacts'\)\.insert\(\{/);
  assert.ok(!/contact_email: item\./.test(svc), '掲載の行にメールを入れている');
});

test('メールが空なら、掲載を送らせない', () => {
  assert.match(app, /if \(contact && !contact\.contactEmail\.trim\(\)\)/);
  assert.match(app, /公開はされません。/);
});

test('どの欄が公開されるか、入力画面に書く', () => {
  for (const label of ['Webサイト（公開されます）', 'SNS（公開されます）', 'メール（必須・運営のみ／公開されません）', '電話（任意・運営のみ／公開されません）']) {
    assert.ok(app.includes(label), label);
  }
  assert.match(app, /代表者名（運営のみ／公開されません）/);
});

test('外部リンクは rel で切り離す', () => {
  assert.match(app, /rel="noopener noreferrer nofollow"/);
});
