/**
 * 掲載の行は誰でも読める。画面に出さない値でも、行に入れたら公開したのと同じ。
 *
 * 2026-12-22: 「運営のみ／公開されません」と書いたメールと電話が、入力の控え
 * （payload.formValues）に入っていて、公開APIから読めた。12月20日の編集機能で混入した。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PRIVATE_FORM_KEYS, privateRealName, publicFormValues } from '../src/lib/listingPrivacy.ts';

const app = readFileSync('src/App.tsx', 'utf8');
const service = readFileSync('src/services/directoryService.ts', 'utf8');
const guard = readFileSync('supabase/migrations/20261222100000_strip_private_listing_form_values.sql', 'utf8');

test('非公開の欄は、公開の行に入れる控えから外れる', () => {
  const values = {
    name: '山田 花子', activityName: 'はなヨガ', profile: '紹介文',
    contactEmail: 'private@example.com', contactPhone: '090-0000-0000',
    representative: '代表 太郎', contact: '03-0000-0000', onlineUrl: 'https://example.com/room',
    websiteUrl: 'https://example.com',
  };
  const out = publicFormValues('teacher', values);
  for (const key of PRIVATE_FORM_KEYS) assert.equal(key in out, false, `${key} が控えに残っている`);
  assert.equal(JSON.stringify(out).includes('private@example.com'), false);
  assert.equal(JSON.stringify(out).includes('090-0000-0000'), false);
  // 公開してよい値は残す（編集画面で開くため）。
  assert.equal(out.activityName, 'はなヨガ');
  assert.equal(out.websiteUrl, 'https://example.com');
});

test('活動名を別に書いた先生の氏名は、公開の行に入れない', () => {
  assert.equal(privateRealName('teacher', { name: '山田 花子', activityName: 'はなヨガ' }), '山田 花子');
  assert.equal('name' in publicFormValues('teacher', { name: '山田 花子', activityName: 'はなヨガ' }), false);
  // 活動名が無ければ、氏名がそのまま公開名になる。控えにも残す。
  assert.equal(privateRealName('teacher', { name: '山田 花子', activityName: '' }), null);
  assert.equal(publicFormValues('teacher', { name: '山田 花子' }).name, '山田 花子');
  // スクール名・イベント名・クラブ名は公開名そのもの。
  assert.equal(publicFormValues('school', { name: 'スクール', activityName: 'x' }).name, 'スクール');
});

test('掲載の行を作るところで、必ず控えを通している', () => {
  assert.match(service, /payload: \{ formValues: publicFormValues\(item\.type, formValues\) \}/);
  assert.ok(!/payload: \{ formValues \}/.test(service), '控えをそのまま入れている');
});

test('編集画面は、非公開の値を運営用の表から読み、保存もそこへ書く', () => {
  const fetchBlock = service.slice(service.indexOf('export async function fetchListingFormValues'), service.indexOf('export async function updateListing'));
  assert.match(fetchBlock, /from\('listing_contacts'\)/, '編集画面が連絡先を読んでいない');
  const updateBlock = service.slice(service.indexOf('export async function updateListing'));
  assert.match(updateBlock, /from\('listing_contacts'\)\s*\.update\(contact\)/, '編集しても連絡先が古いまま');
});

test('DBにも番人がいる（コードの修正が公開される前でも漏れない）', () => {
  for (const table of ['teachers', 'schools', 'events', 'clubs']) {
    assert.match(guard, new RegExp(`create trigger strip_private_form_values before insert or update on public\\.${table}`), `${table} に番人が無い`);
  }
  // 番人が外す欄は、コードが外す欄に必ず含まれる。
  const stripped = [...guard.matchAll(/\{formValues,([A-Za-z]+)\}/g)].map((m) => m[1]).filter((k) => k !== 'name');
  assert.ok(stripped.length >= 4);
  for (const key of stripped) assert.ok((PRIVATE_FORM_KEYS as readonly string[]).includes(key), `${key} をコードが外していない`);
});

test('写真の欄は、保存の仕組みができるまで出さない', () => {
  // 2026-12-22: ファイル名を受け取るだけで、写真はどこにも保存していなかった。
  assert.ok(!app.includes("type: 'file'"), '保存されない写真欄が出ている');
});

test('今後 public に作る表は、同じファイルで保護を有効にする', () => {
  // 2026-12-22: 控えの表が保護なしで置かれていた。この日以降のマイグレーションに適用する。
  const files = readdirSync('supabase/migrations').filter((f) => f >= '20261222090000');
  for (const f of files) {
    const sql = readFileSync(`supabase/migrations/${f}`, 'utf8');
    for (const m of sql.matchAll(/create table (?:if not exists )?public\.([a-z0-9_]+)/gi)) {
      assert.match(sql, new RegExp(`alter table public\\.${m[1]} enable row level security`, 'i'), `${f}: ${m[1]} の保護が無い`);
    }
  }
});
