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

// --- 保存の結果の見せ方 ---
// 2026-12-17: 保存の返事を待たずに「記録を保存しました」と緑の✓を出していた。
// ChatGPTの指摘（#139）の3点目が、#140 では pending のときだけ残っていた。
import { readFileSync } from 'node:fs';

test('保存の返事が来るまでは「保存しました」と言わない', () => {
  const src = readFileSync('src/DiagnosisV2Page.tsx', 'utf8');
  const head = src.slice(src.indexOf('saveOutcome === "failed" ? "記録を保存できませんでした"'));
  const block = head.slice(0, head.indexOf('</h2>'));
  assert.match(block, /saveOutcome === "pending" \? "記録を保存しています…"/);
  // pending が「記録を保存しました」に落ちないこと。
  const pendingIdx = block.indexOf('"pending"');
  const doneIdx = block.indexOf('"記録を保存しました"');
  assert.ok(pendingIdx >= 0 && doneIdx >= 0 && pendingIdx < doneIdx, 'pending を先に見る');
});

test('緑の✓は、保存できたときだけ', () => {
  const src = readFileSync('src/DiagnosisV2Page.tsx', 'utf8');
  assert.match(src, /background: saveOutcome === "saved" \|\| saveOutcome === "local" \? C\.ok : C\.muted/);
  assert.match(src, /saveOutcome === "failed" \? "!" : saveOutcome === "pending" \? "…" : "✓"/);
});

// --- 古い記録の扱い（グロックの文書が挙げていたエッジケース） ---
import { monthsSince, formatRecordDate, STALE_PREVIOUS_DAYS } from '../src/lib/diagnosisHistoryView';

const 基準日 = new Date('2026-12-17T12:00:00+09:00');

test('半年より新しい記録は、間が空いたとは言わない', () => {
  assert.equal(monthsSince('2026-12-01T00:00:00Z', 基準日), null);
  assert.equal(monthsSince('2026-09-01T00:00:00Z', 基準日), null, '約3か月半');
  assert.equal(STALE_PREVIOUS_DAYS, 180);
});

test('半年以上前なら、空いた月数を返す', () => {
  assert.equal(monthsSince('2026-06-01T00:00:00Z', 基準日), 7);
  assert.equal(monthsSince('2025-12-17T00:00:00Z', 基準日), 12);
});

test('日付が無い・壊れていても落ちない', () => {
  assert.equal(monthsSince(undefined, 基準日), null);
  assert.equal(monthsSince('これは日付ではない', 基準日), null);
});

test('年をまたいだ記録には年を付ける', () => {
  // 表示は端末のタイムゾーンで出す（利用者の日付が正しい）。
  // 日付そのものは環境で変わるので、年が付くかどうかだけを見る。
  assert.doesNotMatch(formatRecordDate('2026-07-15T03:00:00Z', 基準日), /年/, '今年なら年は付けない');
  assert.match(formatRecordDate('2025-07-15T03:00:00Z', 基準日), /^2025年/, '去年なら年を付ける');
});

test('古い前回を「少し前へ」と書かない', () => {
  const src = readFileSync('src/DiagnosisV2Page.tsx', 'utf8');
  const block = src.slice(src.indexOf('const gap = monthsSince'), src.indexOf('今回は少し前へ'));
  assert.match(block, /gap !== null/, '古いときは別の文にする');
  assert.match(src, /間が空いた分、今日は無理のない範囲から始めましょう/);
});
