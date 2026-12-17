import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildHistoryView, type HistoryRow } from '../src/lib/diagnosisHistoryView';

const row = (id: string, date: string, issue: string): HistoryRow =>
  ({ id, date, issue, style: 'テスト流派', match: 90 });

const 今回 = row('new', '12月17日', '肩の重さ');
const 前回 = row('old', '11月2日', '休まらない頭');

test('2回目：今回と前回が正しく分かれる', () => {
  const v = buildHistoryView([今回, 前回], 'new');
  assert.equal(v.current?.date, '12月17日');
  assert.deepEqual(v.previous.map((r) => r.id), ['old']);
  assert.equal(v.visitCount, 2);
});

test('保存が間に合わず、今回の記録がまだ履歴に無いとき', () => {
  // ChatGPTの指摘した場面。以前はここで前回が比較から消え、「初回」と出ていた。
  const v = buildHistoryView([前回], 'new');
  assert.equal(v.current, undefined, '今回は見つからない');
  assert.deepEqual(v.previous.map((r) => r.id), ['old'], '前回は残り続ける');
});

test('保存できず記録IDが無いときも、前回は消えない', () => {
  const v = buildHistoryView([前回], null);
  assert.deepEqual(v.previous.map((r) => r.id), ['old']);
});

test('初回：履歴が無ければ比較は出ない', () => {
  const v = buildHistoryView([], null);
  assert.deepEqual(v.previous, []);
  assert.equal(v.visitCount, 1);
});

test('デモ行は、実際の記録が無いときだけ使う', () => {
  const demo = [row('demo', '7月15日', '休まらない頭')];
  assert.deepEqual(buildHistoryView([], null, demo).previous.map((r) => r.id), ['demo']);
  assert.deepEqual(buildHistoryView([今回], 'new', demo).previous, [], '実データがあればデモは出さない');
});

test('前回までは3件まで', () => {
  const rows = [今回, ...Array.from({ length: 6 }, (_, i) => row(`p${i}`, `${i}月1日`, '記録'))];
  assert.equal(buildHistoryView(rows, 'new').previous.length, 3);
});
