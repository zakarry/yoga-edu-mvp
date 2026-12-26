import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { PAGES, SAFETY, SOURCES, blocksFor, needsSafety, teacherChunks } from '../src/textbook/textbook';
import { CHECK_REFS, textbookDrill } from '../src/textbook/drill';
import { showTextbookPreview } from '../src/textbook/preview';

const raw = readFileSync('src/textbook/pages.json', 'utf8');
const every = new Set(PAGES.flatMap((p) => p.blocks.map((b) => `${p.id}/${b.id}`)));

test('本番のホストでは出さない。確認用の画面でも、指定したときだけ', () => {
  for (const h of ['yogai.net', 'www.yogai.net', 'stupendous-capybara-4ddef2.netlify.app', 'deploy-preview-1--x.netlify.app.example.com']) {
    assert.equal(showTextbookPreview(h, '?entry=textbook'), false, h);
  }
  assert.equal(showTextbookPreview('deploy-preview-222--x.netlify.app', '?entry=textbook'), true);
  assert.equal(showTextbookPreview('deploy-preview-222--x.netlify.app', ''), false);
});

test('文章は最初の読み込みに混ぜない', () => {
  const main = readFileSync('src/main.tsx', 'utf8');
  assert.doesNotMatch(main, /from '\.\/textbook\/(textbook|TextbookPreview)'/);
});

test('どの部品にも、出典と日本語・英語がある', () => {
  for (const p of PAGES) for (const b of p.blocks) {
    assert.ok(b.sources.length > 0, `${p.id}/${b.id}`);
    for (const s of b.sources) assert.ok(SOURCES[s], `${p.id}/${b.id}: ${s}`);
  }
  const walk = (v: unknown, at: string): void => {
    if (!v || typeof v !== 'object') return;
    if ('ja' in v) { assert.ok((v as { ja: unknown }).ja && (v as { en?: unknown }).en, at); return; }
    for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`);
  };
  walk(PAGES, 'pages');
});

test('専門の説明は一般向けに出さず、専門には一般の内容も出す', () => {
  for (const p of PAGES) {
    const a = blocksFor(p, 1).map((b) => b.id);
    const b = blocksFor(p, 2).map((x) => x.id);
    assert.ok(a.every((id) => b.includes(id)) && b.length > a.length, p.id);
  }
});

test('アーサナ→呼吸→瞑想の順と、やめる目安が、どのページにもある', () => {
  for (const p of PAGES) {
    const flow = p.blocks.find((b) => b.type === 'flow');
    assert.ok(flow && flow.type === 'flow');
    assert.deepEqual(flow.steps.map((s) => s.kind), ['asana', 'breath', 'meditation'], p.id);
    assert.ok(needsSafety(p));
  }
});

test('直すと決めた書き方が戻っていない', () => {
  for (const w of ['約1分後', '正常範囲', 'Apple', 'Galaxy', 'Garmin', 'インド政府公式', '睡眠の質が上が', '免疫', '監修', '耳に手を当て', '90〜110', '考案した', '改善トレーニング', '理想型', 'とても良い', '最高のパフォーマンス', '10〜12秒', '分だけお腹', 'だれにでも起こります', '医師や知識のある指導者']) {
    assert.ok(!raw.includes(w), w);
  }
  const sleep = PAGES.find((p) => p.id === '8-2')!.blocks.find((b) => b.type === 'stages');
  assert.ok(sleep && sleep.type === 'stages');
  assert.deepEqual(sleep.stages.map((s) => s.key), ['N1', 'N2', 'N3', 'R']);
});

test('AI先生には、承認した部品だけを、注意と出典つきで渡す', () => {
  assert.deepEqual(teacherChunks(new Set()), []);
  const one = teacherChunks(new Set(['17-3/nadi', '17-3/check']));
  assert.equal(one.length, 1);
  assert.match(one[0].text, /めまい/);
  assert.match(one[0].text, /119番/);
  assert.ok(one[0].sources.length);
  assert.equal(teacherChunks(every).some((c) => c.ref.endsWith('/check')), false);
});

test('確認問題の正解は1つ', () => {
  for (const p of PAGES) for (const b of p.blocks) if (b.type === 'check') {
    assert.equal(b.options.filter((o) => o.correct).length, 1, p.id);
  }
});

test('絵の大きさは実物の縦横比どおりに指定する', () => {
  const view = readFileSync('src/textbook/TextbookPreview.tsx', 'utf8');
  for (const [, name, w, h] of view.matchAll(/'?([a-z0-9-]+)'?: \{ src: \w+, w: (\d+), h: (\d+) \}/g)) {
    const file = readFileSync(`src/assets/textbook/${name}.webp`);
    assert.equal(file.toString('latin1', 12, 16), 'VP8 ');
    assert.deepEqual([file.readUInt16LE(26) & 0x3fff, file.readUInt16LE(28) & 0x3fff], [Number(w), Number(h)], name);
    assert.ok(statSync(`src/assets/textbook/${name}.webp`).size < 120_000);
  }
});

test('ボックス呼吸は四つが同じ長さで、相談する人を練習より先に出す', () => {
  const p = PAGES.find((x) => x.id === '6-13')!;
  const box = p.blocks.find((b) => b.id === 'box');
  assert.ok(box && box.type === 'practice');
  assert.deepEqual(box.steps.map((s) => s.dir), ['in', 'hold', 'out', 'hold']);
  assert.ok(p.blocks.findIndex((b) => b.id === 'ask') < p.blocks.findIndex((b) => b.id === 'box'));
});

test('呼吸を数えた記録は、保存も送信もしない', () => {
  const view = readFileSync('src/textbook/TextbookPreview.tsx', 'utf8');
  assert.doesNotMatch(view, /localStorage|sessionStorage|fetch\(|supabase|gtag/);
});

test('ドリルには承認した問題だけを、教科書と同じ正解と理由で渡す', () => {
  assert.deepEqual(textbookDrill(new Set()), []);
  assert.deepEqual(textbookDrill(new Set(['17-3/nadi'])), []);
  const all = textbookDrill(CHECK_REFS);
  assert.equal(all.length, PAGES.length);
  for (const q of all) {
    const block = PAGES.find((p) => p.id === q.pageId)!.blocks.find((b) => b.type === 'check');
    assert.ok(block && block.type === 'check');
    const right = block.options.find((o) => o.correct)!;
    assert.equal(q.choices[q.correctIndex], right.text.ja, q.entryId);
    assert.equal(q.reasons[q.correctIndex], right.why.ja, q.entryId);
    assert.equal(q.choices.length, block.options.length);
  }
});

test('119番の目安は、どのページでも1か所から出し、意識の異常に条件を付けない', () => {
  for (const w of ['息切れ', '胸の痛み', '圧迫される', '唇が青い', '返事がない', '返事がおかしい']) assert.ok(SAFETY.emergency.ja.some((s) => s.includes(w)), w);
  assert.doesNotMatch(raw.replace(/"safety"[\s\S]*?"pages"/, ''), /強いときは119番|痛みは119番/);
  const view = readFileSync('src/textbook/TextbookPreview.tsx', 'utf8');
  // 練習・1回の流れ・数える練習の3つとも、手順の前に出す。
  assert.ok(view.indexOf('<StopNote') < view.indexOf('className="tb-steps"'));
  assert.match(view, /<StopNote lang=\{lang\} \/><Flow /);
  assert.match(view, /<StopNote lang=\{lang\} \/><p>\{say\(block\.text, lang\)\}<\/p><Observe /);
  assert.doesNotMatch(raw, /ページの下|bottom of this page/);
});

test('確認問題の正解の位置が、1か所に偏らない', () => {
  const at = PAGES.flatMap((p) => p.blocks).flatMap((b) => (b.type === 'check' ? [b.options.findIndex((o) => o.correct)] : []));
  const count = [0, 1, 2].map((i) => at.filter((x) => x === i).length);
  assert.ok(Math.max(...count) - Math.min(...count) <= 1, count.join());
  assert.ok(at.every((x, i) => i === 0 || x !== at[i - 1]), '同じ位置を続けない');
});
