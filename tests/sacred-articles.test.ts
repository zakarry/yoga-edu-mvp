/**
 * 日本の聖地3か所（西之表市・東京スカイツリー・久高島）の詳細記事。
 *
 * 守りたいこと：
 *  - 一覧の3件から記事へ進める。「詳細ページ準備中」と旧い実装案内を残さない。
 *  - 認定主体は3件とも全日本ヨガ連盟。久高島の認定を南城市全域に広げない。
 *  - 開催案内を開催実績に読み替えない。年表は「歩み」。
 *  - 月までの日付に1日を補わない（dateLabel をそのまま出す）。
 *  - 出典記号・supports・status・編集メモを画面に出さない。
 *  - 効能や治療をうたわない。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  SACRED_PAGE_COPY,
  SACRED_PLACES,
  SACRED_SOURCES,
  formatSacredDate,
  getSacredPlace,
  getSacredSource,
  sacredSourceOrder,
} from '../src/data/sacredPlaces.ts';
import { PAGE_META } from '../src/lib/pageMeta.ts';

const listPage = readFileSync('src/components/SacredSitesPage.tsx', 'utf8');
const articlePage = readFileSync('src/components/SacredArticlePage.tsx', 'utf8');
const app = readFileSync('src/App.tsx', 'utf8');

const PLACE_IDS = ['nishinoomote', 'tokyo-skytree', 'kudaka-island'];

test('日本3件の原稿がそろっている', () => {
  assert.deepEqual(SACRED_PLACES.map((p) => p.id), PLACE_IDS);
  for (const place of SACRED_PLACES) {
    assert.ok(place.sections.length > 0, `${place.id} の本文が無い`);
    assert.ok(place.timeline.length > 0, `${place.id} の年表が無い`);
    assert.ok(place.card.summary.length > 20, `${place.id} のカード文が短い`);
    assert.equal(place.card.badge, '全日本ヨガ連盟認定');
    assert.equal(place.recognition.authority, '一般社団法人全日本ヨガ連盟');
  }
  // 4つのスポットがあるのは西之表市だけ。
  assert.equal(getSacredPlace('nishinoomote')?.spots.length, 4);
  assert.equal(getSacredPlace('tokyo-skytree')?.spots.length, 0);
  assert.equal(getSacredPlace('kudaka-island')?.spots.length, 0);
});

test('出典IDがすべて資料一覧に解決する', () => {
  for (const place of SACRED_PLACES) {
    for (const id of sacredSourceOrder(place)) {
      assert.ok(getSacredSource(id), `${place.id} の出典 ${id} が無い`);
    }
    assert.ok(getSacredSource(place.officialLink.sourceId), `${place.id} の公式案内の出典が無い`);
    // 記事に挙げた出典は、すべて本文・認定情報・スポット・年表のどこかから参照されている。
    for (const id of place.sourceIds) {
      assert.ok(sacredSourceOrder(place).includes(id), `${place.id} の ${id} が本文から参照されていない`);
    }
  }
  for (const src of SACRED_SOURCES) {
    assert.ok(src.url.startsWith('https://'), `${src.id} のURLが無い`);
    assert.ok(src.kindLabel.length > 0, `${src.id} の資料区分が無い`);
    assert.ok(src.dateLabel.length > 0, `${src.id} の日付表記が無い`);
  }
});

test('PR記事と開催案内が、資料一覧で見分けられる', () => {
  const kinds = SACRED_SOURCES.map((s) => s.kindLabel);
  assert.ok(kinds.includes('PR記事'), 'PR記事の区分が無い');
  assert.ok(kinds.includes('開催案内'), '開催案内の区分が無い');
  assert.match(articlePage, /\{src\.kindLabel\}/, '資料区分を画面に出していない');
});

test('一覧の3件から記事へ進める（準備中と旧い実装案内を残さない）', () => {
  assert.match(listPage, /onClick=\{onOpen\}/, '「詳しく見る」が押せない');
  assert.ok(!listPage.includes('現時点では一覧UIのみの実装です'), '旧い実装案内が残っている');
  assert.ok(!listPage.includes('将来拡張を見据えた紹介ページ'), '旧い実装案内が残っている');
  // 「詳細ページ準備中」は海外4件の側だけ。
  const japanBlock = listPage.slice(listPage.indexOf('function JapanSiteCard'), listPage.indexOf('function WorldSiteCard'));
  assert.ok(!japanBlock.includes('詳細ページ準備中'), '日本3件に準備中が残っている');
  assert.ok(listPage.includes('詳細ページ準備中'), '海外4件の準備中まで外している');
  // 海外4件とそのクレジットは残す。
  for (const name of ['Rishikesh', 'Mysore', 'Bali', 'Sedona']) {
    assert.ok(listPage.includes(name), `${name} が消えている`);
  }
  assert.match(listPage, /sacred-site-credit/, '写真のクレジットが消えている');
});

test('共有できるURLで、直接開いても再読み込みしても記事が出る', () => {
  for (const id of PLACE_IDS) {
    const key = `sacred/${id}`;
    assert.ok(PAGE_META[key], `${key} の題名と説明文が無い`);
    assert.equal(PAGE_META[key].entry, key);
    // indexable のときだけ、ビルドでHTMLを書き出してパス型URLにする（再読み込みで404にしない）。
    assert.equal(PAGE_META[key].indexable, true, `${key} のHTMLが書き出されない`);
    assert.ok(app.includes(`'${key}':`), `${key} を画面に結び付けていない`);
  }
  assert.match(app, /SACRED_ARTICLE_PAGES/, '記事の画面を出していない');
  assert.match(app, /onBackToList=\{\(\) => moveTo\('sacred-sites'\)\}/, '一覧へ戻れない');
});

test('久高島の認定を、南城市全域に広げない', () => {
  const kudaka = getSacredPlace('kudaka-island');
  assert.ok(kudaka);
  assert.equal(kudaka.recognition.scope, '久高島（沖縄県南城市知念久高）');
  const text = JSON.stringify(kudaka);
  assert.ok(!text.includes('南城市全域'), '南城市全域の認定と書いている');
  assert.ok(!text.includes('包括協定'), '確認していない協定を書いている');
  // 大使館の後援・大使の出席を、インド政府等による認定に置き換えない。
  for (const place of SACRED_PLACES) {
    const t = JSON.stringify(place);
    assert.ok(!/インド政府(が|による|から).{0,6}認定/.test(t), `${place.id} でインド政府の認定と書いている`);
    assert.ok(!/(AYUSH|国連).{0,8}認定/.test(t), `${place.id} で認定主体を取り違えている`);
  }
});

test('開催案内を開催実績に読み替えない', () => {
  assert.match(articlePage, /<h3>歩み<\/h3>/, '年表の見出しが「歩み」ではない');
  assert.ok(!articlePage.includes('開催実績'), '年表を開催実績と呼んでいる');
  const kudaka = getSacredPlace('kudaka-island');
  const announced = kudaka!.timeline.filter((t) => t.dateLabel.includes('開催分の案内'));
  assert.ok(announced.length >= 4, '案内として書いた年表が減っている');
});

test('月までの日付に1日を足さない', () => {
  assert.equal(formatSacredDate('2021-09'), '2021年9月');
  assert.equal(formatSacredDate('2020-06-01'), '2020年6月1日');
  const skytree = getSacredPlace('tokyo-skytree');
  assert.ok(skytree!.timeline.some((t) => t.dateLabel === '2021年9月'), '月までの日付が変わっている');
  // 年表は dateLabel をそのまま出す。
  assert.match(articlePage, /\{item\.dateLabel\}/, '年表の日付を組み立て直している');
});

test('画面に出さないもの（出典記号・supports・status・編集メモ）', () => {
  for (const hidden of ['supports', 'status', 'datePrecision', 'dateMeaning', 'EDITORIAL_REVIEW']) {
    assert.ok(!articlePage.includes(`.${hidden}`), `${hidden} を画面に出している`);
  }
  // 出典は番号で示し、S01 のような記号は出さない。
  assert.ok(!/\{(src|source)\.id\}/.test(articlePage), '出典記号を画面に出している');
  assert.match(articlePage, /order\.indexOf\(id\) \+ 1/, '出典を番号で示していない');
  // 確認日は資料確認日。サイトの公開日・更新日として出さない。
  assert.ok(!/公開日|更新日/.test(articlePage), '確認日を公開日として出している');
});

test('効能や治療をうたわない', () => {
  const banned = ['治る', '治療', '改善します', '効果があります', '病気', '効能'];
  const text = JSON.stringify(SACRED_PLACES) + JSON.stringify(SACRED_PAGE_COPY);
  for (const w of banned) {
    assert.ok(!text.includes(w), `原稿に「${w}」がある`);
  }
});

test('外部リンクは新しいタブでも安全に開く', () => {
  const opens = articlePage.match(/target="_blank"/g) ?? [];
  const safe = articlePage.match(/rel="noopener noreferrer"/g) ?? [];
  assert.ok(opens.length > 0, '外部リンクが無い');
  assert.equal(opens.length, safe.length, 'rel="noopener noreferrer" の無いリンクがある');
});
