import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MUDRAS, MUDRA_SOURCES } from '../src/data/mudras';

// 2026-12-20: 同じ名前でも資料によって手の型が違う。この図鑑がどの資料の型を載せて
// いるのかを、図と並べて読めるようにした。

const byNo = (no: number) => MUDRAS.find((m) => m.no === no)!;

/*
  2026-12-21: 02の採用型を、MDNIY用語集の「人差し指を親指の根元に添える」型から、
  QCIのLevel I公式ガイドの「指先を合わせて掌を下に向ける」型に変えた。図も差し替えた。
  MDNIYの型は別型として資料欄に残してあるが、採用型の断りはQCIの型を指すこと。
*/
test('02チンと03ディヤーナに、採用した型の断りがある', () => {
  assert.match(byNo(2).adoptedForm ?? '', /QCI/);
  assert.match(byNo(2).adoptedForm ?? '', /掌を下/);
  assert.match(byNo(3).adoptedForm ?? '', /Yojana/);
  assert.match(byNo(3).adoptedForm ?? '', /左手の上に右手/);
});

test('03から「身体から遠い前側で」を使わない', () => {
  const d = byNo(3);
  assert.ok(!d.shape.includes('身体から遠い前側'), '手の形');
  assert.ok(!d.practice.includes('身体から遠い前側'), 'やり方');
});

test('15リンガは、実践者本人の左親指だと分かる', () => {
  const l = byNo(15);
  assert.ok(l.shape.includes('実践者本人の左親指'));
  assert.ok(l.practice.includes('自分の左手'));
  // 2026-12-20: 図を自分の手を見下ろす構図に差し替えたので、図の読み方を案内する
  assert.match(l.adoptedForm ?? '', /見下ろしたときの見え方/);
});

test('21スラビは、4組の対応を文で確認できる', () => {
  const s = byNo(21);
  for (const pair of ['右人差し指と左中指', '右中指と左人差し指', '右薬指と左小指', '右小指と左薬指']) {
    assert.ok(s.practice.includes(pair), `やり方に ${pair}`);
    assert.ok((s.adoptedForm ?? '').includes(pair), `図の近くに ${pair}`);
  }
  assert.ok(s.practice.includes('両親指は離して'));
});

test('11スーリヤと13プラーナの出典一覧に、時間欄で引いているS11を出す', () => {
  for (const no of [11, 13]) {
    const m = byNo(no);
    assert.ok(m.time.includes('S11'), `${no}の時間欄がS11を引いている`);
    assert.ok(m.sourceIds.includes('S11'), `${no}の出典一覧にS11がある`);
  }
});

test('効用欄の出典は、その文の根拠のまま変えない', () => {
  // 2026-12-20: 一度ここへ誤ってS11を足した。効用の文はS09/S10に基づく記述で、S11は根拠ではない。
  const surya = byNo(11);
  assert.deepEqual(surya.benefits[0].sourceIds, ['S09', 'S10']);
  assert.deepEqual(byNo(13).benefits[0].sourceIds, ['S09']);
});

test('断り書きは、図のすぐ下に出す', () => {
  const page = readFileSync(new URL('../src/components/MudraPage.tsx', import.meta.url), 'utf8');
  const img = page.indexOf('className="mudra-figure"');
  const note = page.indexOf('mudra-adopted-form');
  const lead = page.indexOf('className="mudra-lead"');
  assert.ok(img < note && note < lead, '図 → 断り書き → 紹介文の順');
});

/*
  2026-12-21: 02の図と文章がずれると、読んだ人が別の手の形を組む。採用型の根拠（QCI）と
  作画参考（『ムドラ全書』）は役割が違うので、取り違えないよう別々に確かめる。
*/

test('02の手順・紹介・採用型に、旧型の「親指の根元」を残さない', () => {
  const c = byNo(2);
  for (const [name, text] of [['手の形', c.shape], ['やり方', c.practice],
    ['短い紹介', c.publicDescription], ['採用した型', c.adoptedForm ?? '']] as const) {
    assert.ok(!text.includes('親指の根元'), `${name}に旧型が残っている`);
  }
});

test('02は、旧型を別型として区別したうえで残す', () => {
  const c = byNo(2);
  const aside = [...c.benefits.map((b) => b.text), ...c.cautions.map((x) => x.text)].join('\n');
  assert.ok(aside.includes('親指の根元'), '別型の記載が消えている');
  assert.ok(/別の型|別型|別の資料/.test(aside), '別型だと分かる書き方になっていない');
});

test('02は、採用型の根拠と作画参考を分けて出す', () => {
  const c = byNo(2);
  assert.ok(c.practice.includes('S19'), '手順がQCIを根拠にしていない');
  const draw = c.cautions.find((x) => x.sourceIds.includes('S20'));
  assert.ok(draw, '作画参考の記載が無い');
  assert.ok(draw!.text.includes('作画'), '作画参考だと分かる書き方になっていない');
  assert.ok(!draw!.text.includes('効用'), '書籍由来の効用を持ち込んでいる');
  // 書籍由来の「献身」を、採用型の説明として付け替えない。
  const all = [c.shape, c.practice, c.publicDescription, c.adoptedForm ?? '',
    ...c.benefits.map((b) => b.text)].join('\n');
  assert.ok(!all.includes('献身'), '書籍由来の効用が採用型の説明に混ざっている');
});

test('02の出典は、QCI・ムドラ全書・MDNIYの3つ', () => {
  assert.deepEqual(byNo(2).sourceIds, ['S19', 'S20', 'S02']);
});

test('印刷書籍の出典は、URLを持たずISBNで示す', () => {
  const qci = MUDRA_SOURCES.find((s) => s.id === 'S19')!;
  assert.equal(qci.url, undefined, 'QCIにURLを作ってはいけない');
  assert.equal(qci.isbn, '978-81-8323-183-1');
  const book = MUDRA_SOURCES.find((s) => s.id === 'S20')!;
  assert.equal(book.isbn, '978-4-86654-015-3');
});

/*
  2026-12-21: 01と02の根拠を、こちらで原典にあたって確かめた。
  - AYUSHのCYP Brochure p.20（瞑想の節）：親指と人差し指の先で輪を作り、残り3本は
    そろえて伸ばし、掌を上に向けて太ももに置く。同文書にChinという語は出てこない。
  - QCIのLevel I公式ガイド：同じ手形を掌を下にして行うとチンと呼ぶ。
  確かめていないページ番号を本文に書かないよう、ここで固定する。
*/

test('01は、確かめたページだけを根拠として書く', () => {
  const j = byNo(1);
  assert.ok(j.practice.includes('S01 p.20'), '確認したページを示していない');
  assert.ok(!j.practice.includes('S03 p.47'), '確認できていないページを書いている');
  assert.ok(!j.time.includes('S03 p.47'), '確認できていないページを書いている');
  assert.ok(j.practice.includes('そろえて'), '3本をそろえる、が落ちている');
});

/*
  2026-12-21: 01の図を、3本をそろえて掌を上に向け太ももに置いた図へ差し替えた。
  手順の文と図が一致したので「図と手順の差」の注記は外した。図を戻すなら注記も
  戻すこと。図と文が食い違ったまま出すのがいちばん悪い。
*/
test('01は、図と手順が一致した前提で書く', () => {
  const gap = byNo(1).cautions.find((c) => c.nature === '図と手順の差');
  assert.equal(gap, undefined, '図を直したのに差の注記が残っている');
});

/*
  2026-12-21: 09ブラフマ。原典（NIT Warangal p.37）は「掌を上に向ける」と明記して
  いる。掌を上に向ければ前腕が回外し、親指側は必ず外を向く。現行の図は親指側が
  内（身体側）に見え、本文と矛盾する。図を差し替えるまで、向きを文章で補う。
  図を直したら、この補足は残したままでよい（読み手の役に立つため）。
*/
test('09ブラフマは、掌を上に向けたときの親指側を明記する', () => {
  const b = byNo(9);
  assert.ok(b.publicDescription.includes('親指側はそれぞれ外側'), '短い紹介に向きが無い');
  const note = b.cautions.find((c) => c.text.includes('回外'));
  assert.ok(note, '向きの補足が無い');
  assert.ok(note!.text.includes('小指側'), 'どちらが内側で接するかが無い');
  assert.ok(note!.nature.includes('編集上の補足'), '原典の記述として出してはいけない');
});
