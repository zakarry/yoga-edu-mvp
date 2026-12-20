import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_AREAS } from '../src/data/prefectures';

// 2026-12-20: 座標表は東京の地名12件しか持っておらず、フォームの活動地域（47都道府県）と
// 一つも重なっていなかった。そのため既定値へ落ち、どの県の先生も地図では渋谷に立っていた。

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const table = app.slice(app.indexOf('const areaCoordinates'), app.indexOf('function getCoordinates'));

const coordOf = (area: string) => {
  const m = new RegExp(`(?:^|[\\s,{])${area}: \\{ lat: (-?[\\d.]+), lng: (-?[\\d.]+) \\}`).exec(table);
  return m ? { lat: Number(m[1]), lng: Number(m[2]) } : null;
};

test('活動地域で選べる場所は、すべて座標を持つ', () => {
  const missing = ALL_AREAS.filter((a) => !coordOf(a));
  assert.deepEqual(missing, [], `座標の無い地域: ${missing.join(', ')}`);
});

test('県ごとに違う場所を指す（全部が同じ点に集まらない）', () => {
  const points = new Set(ALL_AREAS.map((a) => { const c = coordOf(a); return `${c!.lat},${c!.lng}`; }));
  assert.ok(points.size >= 47, `別々の座標が47以上あること（実際 ${points.size}）`);
});

test('座標が日本の範囲に収まっている', () => {
  for (const a of ALL_AREAS) {
    const c = coordOf(a)!;
    assert.ok(c.lat > 20 && c.lat < 46, `${a} の緯度`);
    assert.ok(c.lng > 122 && c.lng < 154, `${a} の経度`);
  }
});

test('いくつかの県が、それらしい位置にある', () => {
  // 県庁所在地の位置。大きくずれていないことだけを見る。
  const near = (area: string, lat: number, lng: number) => {
    const c = coordOf(area)!;
    assert.ok(Math.abs(c.lat - lat) < 0.6 && Math.abs(c.lng - lng) < 0.6, `${area} が ${lat},${lng} の近くにない（${c.lat},${c.lng}）`);
  };
  near('北海道', 43.06, 141.35);
  near('沖縄', 26.21, 127.68);
  near('大阪', 34.69, 135.52);
  near('東京', 35.69, 139.69);
});

test('分からない地域を、実在の街に落とさない', () => {
  assert.ok(!app.includes("areaCoordinates[area] || areaCoordinates['渋谷']"), '既定値を渋谷にしない');
  assert.ok(app.includes("areaCoordinates[area] || areaCoordinates['特に指定なし']"));
  assert.ok(!app.includes("asString(values.activityRegion) || '渋谷'"));
});

// 2026-12-20（続き）: 実際の登録1件を見て分かったこと。

const appSrc = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');

test('レッスン形式に同じものを二度入れない', () => {
  // 実データが ['オンライン','オンライン'] になっていた。
  // 複数選択の「オンライン」と、別欄の「オンライン対応＝可能」が重なる。
  const line = appSrc.split('\n').find((l) => l.trim().startsWith('formats: ['));
  assert.ok(line, 'formats の組み立てが見つかる');
  assert.ok(line!.includes('new Set('), '重複を取る');
});
