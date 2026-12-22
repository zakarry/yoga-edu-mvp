import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const app = readFileSync(new URL('src/App.tsx', root), 'utf8');
const card = readFileSync(new URL('src/components/CardList.tsx', root), 'utf8');
const service = readFileSync(new URL('src/services/directoryService.ts', root), 'utf8');
const data = readFileSync(new URL('src/data.ts', root), 'utf8');
const migDir = new URL('supabase/migrations/', root);
const sql = readdirSync(migDir).sort()
  .filter((f) => readFileSync(new URL(f, migDir), 'utf8').includes('add column if not exists city'))
  .map((f) => readFileSync(new URL(f, migDir), 'utf8')).pop();

/*
  2026-12-22: 先生の掲載は都道府県しか持っておらず、地図のピンは県庁所在地に
  立っていた。小田原の先生も横浜に立つ。任意で市区町村を受けて、文字として出す。
  座標は変えない（市区町村から座標を出すには Geocoding が要る）。
*/

test('市区町村は、4つの掲載すべてのDBに入る', () => {
  assert.ok(sql, 'city のマイグレーションが無い');
  for (const t of ['teachers', 'schools', 'events', 'clubs']) {
    assert.ok(new RegExp(`${t}\\s+add column if not exists city text`).test(sql!), `${t} に city が無い`);
  }
});

test('先生の登録で、市区町村を任意で受ける', () => {
  assert.ok(app.includes("name: 'activityCity'"), '入力欄が無い');
  const i = app.indexOf("name: 'activityCity'");
  const field = app.slice(i, i + 200);
  assert.ok(field.includes('任意'), '任意だと分かる表示になっていない');
  assert.ok(!field.includes('required: true'), '必須にしてはいけない');
  assert.ok(app.includes("city: asString(values.activityCity) || undefined"), '保存していない');
});

test('市区町村は、読み書きの両方を通る', () => {
  assert.ok(data.includes('city?: string;'), '型に無い');
  assert.ok(service.includes('is_published, verified, city'), '読んでいない');
  assert.ok(service.includes('city: item.city ?? null'), '書いていない');
  assert.ok(service.includes('city: row.city ?? undefined'), '渡していない');
});

test('市区町村は、入っていれば一覧に出る', () => {
  assert.ok(card.includes('item.city ?'), '一覧に出していない');
  assert.ok(card.includes('${item.area}'), '都道府県と並べていない');
});
