import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { APPROVED_PAGE_IDS, PAGES, REVISION, SAFETY, SOURCES, blocksFor, commonBefore, moves, needsSafety, noteFor, teacherChunks } from '../src/textbook/textbook';
import { CHECK_REFS, textbookDrill } from '../src/textbook/drill';
import { showTextbook, showTextbookPreview } from '../src/textbook/preview';

const approved = readFileSync('src/textbook/pages.json', 'utf8');
const added = readFileSync('src/textbook/pages-additional.json', 'utf8');
const revision = readFileSync('src/textbook/revision-2.json', 'utf8');
const raw = approved + added + revision;
const every = new Set(PAGES.flatMap((p) => p.blocks.map((b) => `${p.id}/${b.id}`)));

test('本番のホストでは出さない。確認用の画面でも、指定したときだけ', () => {
  for (const h of ['yogai.net', 'www.yogai.net', 'stupendous-capybara-4ddef2.netlify.app', 'deploy-preview-1--x.netlify.app.example.com']) {
    assert.equal(showTextbookPreview(h, '?entry=textbook'), false, h);
  }
  assert.equal(showTextbookPreview('deploy-preview-222--x.netlify.app', '?entry=textbook'), true);
  assert.equal(showTextbookPreview('deploy-preview-222--x.netlify.app', ''), false);
  assert.equal(showTextbookPreview('0a1b2c3d-yogai.zak25g.workers.dev', '?entry=textbook'), true);
  for (const h of ['yogai.zak25g.workers.dev', '0a1b2c3d-other.zak25g.workers.dev', '0a1b2c3d-yogai.zak25g.workers.dev.example.com']) assert.equal(showTextbookPreview(h, '?entry=textbook'), false, h);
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
  walk(REVISION, 'revision');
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

test('119番の目安の一覧は、安全ガイドと4-9に、同じ1か所から出す。意識の異常に条件を付けない', () => {
  for (const w of ['息切れ', '胸の痛み', '圧迫される', '急にふらつく', '唇が青い', '返事がない', '返事がおかしい']) assert.ok(SAFETY.emergency.ja.some((s) => s.includes(w)), w);
  assert.doesNotMatch(approved.replace(/"safety"[\s\S]*?"pages"/, ''), /強いときは119番|痛みは119番/);
  const view = readFileSync('src/textbook/TextbookPreview.tsx', 'utf8');
  // 練習・1回の流れ・数える練習の3つとも、注意を手順の前に出す。行わないときの条件も、注意の中（手順の前）に出す。
  assert.ok(view.indexOf('<SafetyNote lang={lang} size={note} avoid={block.avoid} page={page} />') > 0);
  assert.ok(view.indexOf('<SafetyNote lang={lang} size={note} avoid={block.avoid} page={page} />') < view.indexOf('className="tb-steps"'));
  assert.match(view, /<SafetyNote lang=\{lang\} size=\{note!\} page=\{page\} \/><Flow /);
  assert.match(view, /<SafetyNote lang=\{lang\} size=\{note!\} page=\{page\} \/><p>\{say\(block\.text, lang\)\}<\/p><Observe /);
  // 安全ガイドには、承認ずみの一覧・やめる目安・医師への相談・#7119 を、全部出す。
  const guide = view.slice(view.indexOf('export function SafetyGuide'), view.indexOf('function BlockView('));
  for (const w of ['SAFETY.ask', 'SAFETY.stop[lang]', 'SAFETY.then', '<Emergency', '{first}', 'text={call}', '{rest}']) assert.ok(guide.includes(w), w);
  assert.match(view.slice(view.indexOf('function Emergency'), view.indexOf('function PageRef')), /SAFETY\.call[\s\S]*SAFETY\.emergency\[lang\][\s\S]*SAFETY\.unsure/);
  assert.doesNotMatch(raw, /ページの下|bottom of this page/);
});

test('改訂2：共通の注意は、はじめの練習の前に1回だけ。どの練習からも、共通の注意か安全ガイドへ行ける', () => {
  assert.deepEqual(Object.keys(REVISION.kinds).sort(), PAGES.map((p) => p.id).sort());
  assert.deepEqual(Object.keys(REVISION.hooks).sort(), PAGES.map((p) => p.id).sort());
  for (const p of PAGES) for (const level of [1, 2] as const) {
    const all = blocksFor(p, level);
    const own = all.filter(moves);
    const common = commonBefore(p, all);
    const kind = REVISION.kinds[p.id];
    if (kind === 'know' || p.id === '4-9') {
      assert.equal(common, null, p.id);
      assert.ok(own.every((b) => noteFor(p, b, all) === 'line'), p.id);
    } else {
      assert.equal(common, own[0].id, p.id);
      own.forEach((b, i) => assert.equal(noteFor(p, b, all), p.id === '6-13' && b.id === 'box' ? 'hold' : i === 0 ? 'first' : 'ref', `${p.id}/${b.id}`));
    }
    // 練習の手順があるページを、知識のページにしない。
    if (all.some((b) => b.type === 'practice')) assert.ok(kind === 'practice' || kind === 'special', p.id);
  }
  assert.deepEqual([REVISION.kinds['6-13'], REVISION.kinds['17-3']], ['special', 'special']);
  const n = REVISION.note;
  for (const w of ['苦しさ', 'めまい', '手足や口のしびれ', '胸の痛み', '強い動悸', '不安', 'すぐに練習をやめて']) assert.ok(n.stop.ja.includes(w), w);
  assert.match(n.call.ja, /急な呼吸困難[\s\S]*激しい胸の痛み[\s\S]*待たず119番/);
  for (const w of ['妊娠中', '持病', '痛み', '心臓']) assert.ok(n.ask.ja.includes(w), w);
  for (const t of [n.watch.ja, n.move.ja, n.common.ja]) assert.match(t, /違和感があれば、?すぐに中止/);
  assert.match(n.guide.ja, /緊急時の対応/);
  assert.match(REVISION.guide.number.ja, /数字がよくても/);
});

test('改訂2：6-13は、手順だけを開いても、息を止めない人と場所が分かる', () => {
  const box = PAGES.find((p) => p.id === '6-13')!.blocks.find((b) => b.id === 'box');
  assert.ok(box && box.type === 'practice');
  for (const w of ['妊娠中', '高血圧', '心臓や呼吸器の病気', 'てんかん', '医師に確認するまで', '不安が増す', '運転中', '水の中や水辺', '高い場所', '危険な作業中', '食後すぐ']) assert.ok(box.avoid.ja.includes(w), w);
  assert.doesNotMatch(box.avoid.ja, /上の/);
});

test('改訂2：注意を折りたたまず、安全ガイドへはどのページからも1回で行ける。1ページだけ印刷しても付いてくる', () => {
  const view = readFileSync('src/textbook/TextbookPreview.tsx', 'utf8');
  const note = view.slice(view.indexOf('function CommonNote'), view.indexOf('function BlockView('));
  assert.doesNotMatch(note, /<details|hidden|aria-expanded/);
  assert.match(readFileSync('src/textbook/TextbookReader.tsx', 'utf8'), /\{!guide && <a href="#safety">安全ガイド<\/a>\}/);
  assert.match(view, /<div className="tb-printguide"><SafetyGuide lang=\{lang\} \/><\/div>/);
  const css = readFileSync('src/textbook/textbook.css', 'utf8');
  assert.match(css, /@media print \{[\s\S]*\.tb-printguide \{ display:block; break-before:page; \}/);
  assert.doesNotMatch(css, /#8f2415/);
});

test('改訂2：問いかけは、答えを含む説明より先に出す', () => {
  const view = readFileSync('src/textbook/TextbookPreview.tsx', 'utf8');
  assert.ok(view.indexOf('className="tb-hook"') < view.indexOf('{!leadAfter && lead}'));
  const at = PAGES.find((p) => p.id === '5-7')!.blocks.map((b) => b.id);
  assert.deepEqual(at.slice(0, 6), ['meet', 'atp', 'coin', 'how', 'cell', 'again']);
  assert.equal(REVISION.leadAfter['5-7'], 'how');
});

test('改訂2：ATPの説明で、間違えやすい言い方をしていない', () => {
  const own = JSON.stringify(REVISION.inserts) + JSON.stringify(REVISION.hooks);
  assert.match(own, /アデノシン三リン酸/);
  assert.match(own, /エネルギーそのものの名前ではなく/);
  assert.match(own, /酸素は、エネルギー源そのものではありません/);
  assert.match(own, /酸素を直接使わずに、少しのATPをつくる道もあります/);
  assert.doesNotMatch(own, /深呼吸|深い呼吸|\d+分子|\d+倍|\d+%|酸素がなければ/);
  const at = (id: string) => PAGES.find((p) => p.id === id)!.blocks.map((b) => b.id);
  assert.ok(at('5-7').indexOf('atp') < at('5-7').indexOf('cell'));
  assert.equal(at('4-1')[at('4-1').indexOf('route') + 1], 'atp');
});

test('確認問題の正解の位置が、1か所に偏らない', () => {
  const at = PAGES.flatMap((p) => p.blocks).flatMap((b) => (b.type === 'check' ? [b.options.findIndex((o) => o.correct)] : []));
  const count = [0, 1, 2].map((i) => at.filter((x) => x === i).length);
  assert.ok(Math.max(...count) - Math.min(...count) <= 1, count.join());
  assert.ok(at.every((x, i) => i === 0 || x !== at[i - 1]), '同じ位置を続けない');
});

test('先に承認された11ページは、変えていない', () => {
  // 直すときは、大橋さんの承認をもらってから、この値を入れ替える。
  // 2026-12-26 23:06 に承認：共通の「すぐやめる」の文だけを変えた。11ページの本文は前と同じ。
  // 2026-12-27 12:18 に承認：119番の目安に「支えなしで立てないほど、急にふらつく」を足した（総務省消防庁の資料による）。ほかは同じ。
  assert.equal(createHash('sha256').update(approved).digest('hex'), '1b806678d635832bb42fa61d0ebeed2a67f5e234884f8c800e4ac2ced2a8b18e');
});

test('追加の14ページも承認ずみ。変えていない', () => {
  // 2026-12-26 23:50 に、第3版の本文が承認された。直すときは、承認をもらってから、この値を入れ替える。
  assert.equal(createHash('sha256').update(added).digest('hex'), 'f307eac7b55ea3412f8f56ef22b7d0571e5d0cde4a4182dc154ca637f956cee3');
  const more = JSON.parse(added) as { status: string; pages: { id: string }[] };
  assert.equal(more.status, 'approved');
  assert.equal(more.pages.length, 14);
  assert.equal(PAGES.length, 25);
  assert.equal(new Set(PAGES.map((p) => p.id)).size, 25);
  assert.ok(PAGES.every((p) => APPROVED_PAGE_IDS.has(p.id)));
});

test('改訂2は承認ずみ。変えていない。公開版に、確認用の言葉が残っていない', () => {
  // 2026-12-28 18:51 に承認（本文・ATPの説明・安全情報・色分け・問いかけ）。もくじの紹介文は、同じ日の指示で加えた。
  assert.equal(REVISION.status, 'approved');
  assert.equal(createHash('sha256').update(revision).digest('hex'), 'f1d72db5878fae8cec72376c2dba93110cfaa13a7865f0d7fb9c15de43e885b0');
  const reader = readFileSync('src/textbook/TextbookReader.tsx', 'utf8');
  for (const w of ['承認前', '未公開', '確認用の見本', '試作', '25ページ']) assert.ok(!reader.includes(w) && !revision.includes(w), w);
  assert.match(reader, /この25の教材から出題します/);
  assert.match(reader, /REVISION\.teasers\[p\.id\] \?\? p\.lead/);
});

test('薬・病名・息止めについて、危ない言い方をしていない', () => {
  for (const w of ['薬をやめてよい', '必ず治', '治ります', '血圧が下が', '長く止めるほど上達', '袋を口に当てます']) assert.ok(!added.includes(w), w);
});

test('以前の図版との食い違い：21件すべてに、直した説明と行き先がある。行き先は今の教科書のページ', () => {
  const legacy = JSON.parse(readFileSync('src/textbook/legacy.json', 'utf8')) as { old: string; page: string; way: string; was: string; now: string }[];
  assert.equal(legacy.length, 21);
  assert.equal(new Set(legacy.map((x) => x.old)).size, 21);
  for (const x of legacy) {
    assert.ok(PAGES.some((p) => p.id === x.page), x.old);
    assert.ok(['replace', 'exclude', 'remove'].includes(x.way) && x.was && x.now, x.old);
  }
});

test('安全ガイドのやめる目安は、承認された文のとおり、やめる→119番→それ以外の順に出す', () => {
  assert.deepEqual(SAFETY.then.map((t) => t.ja), [
    'まず、練習をやめます。',
    '119番の目安に当てはまるときは、回復を待たず、すぐに119番に連絡します。',
    'それ以外のときは、無理に深く吸わず、自然な呼吸に戻します。症状が続くときや、体調に不安があるときは、医療機関に相談してください。',
  ]);
  assert.equal(SAFETY.emergency.ja.length, 7);
  for (const p of PAGES) assert.ok(needsSafety(p), p.id);
});

test('印刷：本文の枠は、ふつうに上から並べる（並べ方の指定があると、改ページの位置で枠が消えた）', () => {
  assert.match(readFileSync('src/textbook/textbook.css', 'utf8'), /@media print \{[\s\S]*?\.tb-body \{ display:block; \}/);
});

test('紙袋で吐いた息を吸い直す方法は、使わないと書く', () => {
  assert.match(added, /紙袋などを口に当て、吐いた息を吸い直す方法は使いません。周りの人にもすすめません。/);
  assert.doesNotMatch(raw, /自分の判断で行いません/);
});

test('受験者が読む教科書は、設定があるときだけ出る。承認された日本語だけで、検定の範囲だけを出す', () => {
  assert.equal(showTextbook(undefined, 'yogai.net', '?entry=textbook'), false);
  assert.equal(showTextbook('off', 'yogai.net', '?entry=textbook'), false);
  assert.equal(showTextbook('on', 'yogai.net', ''), false);
  assert.equal(showTextbook('on', 'yogai.net', '?entry=textbook'), true);
  assert.equal(showTextbook(undefined, 'yogai.net', '?entry=textbook-reader'), false);
  assert.equal(showTextbook(undefined, 'deploy-preview-236--a.netlify.app', '?entry=textbook-reader'), true);
  const reader = readFileSync('src/textbook/TextbookReader.tsx', 'utf8');
  assert.match(reader, /<PageArticle key=\{page\.id\} page=\{page\} level=\{1\} lang="ja" \/>/);
  assert.doesNotMatch(reader, /TextbookDrill|notes/);
});
