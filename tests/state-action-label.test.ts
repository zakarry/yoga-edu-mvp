import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../src/services/teacherResponseService.ts', import.meta.url), 'utf8');
const start = src.indexOf('export function buildUserStateResponse');
const end = src.indexOf('export function buildCasualResponse');
assert.ok(start > 0 && end > start, 'buildUserStateResponse が見つからない');
// コメント行は検査の対象外（説明文の中に『呼吸法をご案内』などが出てくるため）
const body = src.slice(start, end).split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');

// actionLabel を代入している行ごとに、その直前のまとまり（返答の文面）と突き合わせる
const blocks = body.split(/\n(?=[ \t]*(?:\} else if|\} else \{|if \())/);

test('返答が呼吸を約束しているなら、ボタンも呼吸と言う', () => {
  const breathing = blocks.filter((b) => /呼吸法をご案内/.test(b));
  assert.ok(breathing.length > 0, '呼吸法を案内する分岐が無い');
  for (const b of breathing) {
    const m = b.match(/actionLabel = '([^']+)'/);
    assert.ok(m, 'ボタンの文言が設定されていない');
    assert.match(m![1], /呼吸/, `返答は呼吸法を案内するのに、ボタンが「${m![1]}」`);
  }
});

test('返答がストレッチを約束しているなら、ボタンもストレッチと言う', () => {
  const stretch = blocks.filter((b) => /ストレッチ/.test(b) && /actionLabel/.test(b));
  assert.ok(stretch.length > 0, 'ストレッチを案内する分岐が無い');
  for (const b of stretch) {
    const m = b.match(/actionLabel = '([^']+)'/);
    assert.ok(m, 'ボタンの文言が設定されていない');
    assert.match(m![1], /ストレッチ/, `返答はストレッチを案内するのに、ボタンが「${m![1]}」`);
  }
});

test('行き先は open_today_plan のまま', () => {
  assert.match(body, /action: \{ type: 'open_today_plan', label: actionLabel \}/);
  assert.equal((body.match(/action: \{ type:/g) ?? []).length, 1, '行き先が増えている');
});

test('どの分岐にも当てはまらないときの初期値がある', () => {
  assert.match(body, /let actionLabel = '今日のヨガを作る'/);
});
