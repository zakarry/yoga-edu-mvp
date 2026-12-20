import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MUDRAS } from '../src/data/mudras';

// 2026-12-20: 同じ名前でも資料によって手の型が違う。この図鑑がどの資料の型を載せて
// いるのかを、図と並べて読めるようにした。

const byNo = (no: number) => MUDRAS.find((m) => m.no === no)!;

test('02チンと03ディヤーナに、採用した型の断りがある', () => {
  assert.match(byNo(2).adoptedForm ?? '', /MDNIY/);
  assert.match(byNo(2).adoptedForm ?? '', /親指の根元/);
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
