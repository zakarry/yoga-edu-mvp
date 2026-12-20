import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const app = readFileSync(new URL('src/App.tsx', root), 'utf8');
const card = readFileSync(new URL('src/components/CardList.tsx', root), 'utf8');
const moderation = readFileSync(new URL('src/components/ListingModerationPage.tsx', root), 'utf8');
const service = readFileSync(new URL('src/services/directoryService.ts', root), 'utf8');
const migDir = new URL('supabase/migrations/', root);
const guardSql = readdirSync(migDir)
  .sort()
  .filter((f) => readFileSync(new URL(f, migDir), 'utf8').includes('function public.guard_listing_moderation'))
  .map((f) => readFileSync(new URL(f, migDir), 'utf8'))
  .pop();

/*
  2026-12-21: 承認を「門」から「印」に変えた。掲載は登録と同時に公開し、連盟が
  確かめたものだけに verified の印を付ける。管理者は1人なので、門にすると人数が
  増えたとき必ず詰まる。資格は自己申告と決めてあり、人が見て止めていたのは
  ゴミと悪用だけだった。
*/

test('登録した掲載は、その場で公開される', () => {
  assert.ok(guardSql, 'guard_listing_moderation のマイグレーションが無い');
  const insertBranch = guardSql!.slice(guardSql!.indexOf("if tg_op = 'INSERT'"), guardSql!.indexOf("elsif tg_op = 'UPDATE'"));
  assert.ok(insertBranch.includes('new.is_published := true;'), '登録時に公開されない');
  assert.ok(insertBranch.includes('new.verified := false;'), '印が勝手に付いてはいけない');
});

test('本人は、公開の可否と印と持ち主を書き換えられない', () => {
  const updateBranch = guardSql!.slice(guardSql!.indexOf("elsif tg_op = 'UPDATE'"));
  assert.ok(updateBranch.includes('new.is_published := old.is_published;'), '下げた公開を本人が戻せてしまう');
  assert.ok(updateBranch.includes('new.verified := old.verified;'), '本人が印を付けられてしまう');
  assert.ok(updateBranch.includes('new.profile_id := old.profile_id;'), '持ち主を奪えてしまう');
});

test('印は検索結果に出る', () => {
  assert.ok(card.includes('item.verified === true'));
  assert.ok(card.includes('連盟会員'));
  // 「確認済み」「認証済み」とは書かない。資格は本人の申告（tests/pro-yoga-teacher.test.ts と同じ趣旨）。
  for (const wrong of ['連盟確認済み', '運営確認済み', '認証済み']) assert.ok(!card.includes(wrong), wrong);
  assert.ok(service.includes('is_published, verified'), 'verified を読んでいない');
  assert.ok(service.includes('verified: row.verified ?? false'), 'verified を渡していない');
});

test('運営は、印を付け外しできる', () => {
  assert.ok(service.includes('export async function setListingVerified'));
  assert.ok(moderation.includes('setListingVerified(item.type, item.id, !item.verified)'));
});

test('待たせる約束は、どこにも残っていない', () => {
  for (const [name, text] of [['App.tsx', app], ['CardList.tsx', card]] as const) {
    assert.ok(!text.includes('確認してから公開します'), `${name} に待たせる文が残っている`);
  }
  assert.ok(app.includes('登録と同時に公開しました'), '登録後の案内が実態と合っていない');
  assert.ok(app.includes('登録するとすぐに公開されます'));
});
