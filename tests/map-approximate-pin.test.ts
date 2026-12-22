import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const map = readFileSync(new URL('../src/components/MapView.tsx', import.meta.url), 'utf8');

/*
  2026-12-22: 市区町村が未登録の掲載は、都道府県から県庁所在地の座標を当てている。
  同じ見た目のピンだと正確な場所に見える。「神奈川」と入れると横浜に立ち、
  小田原の先生も横浜に立つ、という指摘を受けた変更。
*/

test('市区町村が無い掲載は、白抜きのピンで区別する', () => {
  assert.ok(map.includes('buildMarker(pinColors[item.type], !item.city)'), '区別していない');
  const fn = map.slice(map.indexOf('function buildMarker'));
  assert.ok(fn.includes("approximate ? '#fff' : color"), '白抜きになっていない');
  assert.ok(fn.includes('stroke="${color}"'), '輪郭が無いと白いピンが見えない');
});

test('吹き出しで、目安であることを言う', () => {
  assert.ok(map.includes('ピンは${escapeHtml(item.area)}の目安の位置で、実際の場所ではありません'),
    '目安だと書いていない');
  assert.ok(map.includes('item.city\n                  ? `<div'), '市区町村があるときと分けていない');
});

test('ピンを押さない人にも、地図の上で伝える', () => {
  assert.ok(map.includes('visibleItems.some((item) => !item.city)'), '白抜きが無いときも出している、または出していない');
  assert.ok(map.includes('白抜きのピンは、市区町村が未登録の掲載です'), '説明が無い');
});

/*
  2026-12-22: 吹き出しは掲載の名前と紹介文をHTMLとして埋め込んでいる。掲載が
  登録と同時に公開されるようになったため、誰でも書ける文字がそのまま地図上で
  実行されうる状態だった。
*/
test('掲載の文字は、HTMLとして埋める前に逃がす', () => {
  // 見るのは吹き出しのHTMLだけ。marker の title は文字列として渡るので対象外。
  const html = map.slice(map.indexOf('infoWindowRef.current.setContent'), map.indexOf('infoWindow.open'));
  for (const field of ['item.name', 'item.description', 'item.area']) {
    assert.ok(!html.includes('${' + field + '}'), `${field} を逃がさずに埋めている`);
  }
  assert.ok(map.includes('escapeHtml(item.name)'), '名前を逃がしていない');
  assert.ok(map.includes('escapeHtml(item.description)'), '紹介文を逃がしていない');
  const fn = map.slice(map.indexOf('function escapeHtml'), map.indexOf('function buildMarker'));
  for (const ch of ['&amp;', '&lt;', '&gt;', '&quot;', '&#39;']) {
    assert.ok(fn.includes(ch), `${ch} に置き換えていない`);
  }
});
