import data from './pages.json';
import more from './pages-additional.json';
import rev from './revision-2.json';

/*
  2026-12-26: 1枚の画像に文字・絵・問題を焼き込んでいた教科書を、部品に分ける試作。

  文章、絵、手順、注意、出典、確認問題を pages.json に分けて置き、
  画面・印刷・英語版・AI先生が同じ1か所を読む。1文字の直しに画像の編集が要らない。

  - ここに置く確認問題は、公開してよい練習用だけ。正式試験の問題と正答は、
    公開リポジトリにも配信ファイルにも置かない。
  - 25教材の日本語の本文は承認ずみ。公開はまだで、本番のホストでは出さない（preview.ts）。
*/

export type Lang = 'ja' | 'en';
export type Level = 1 | 2;
export type Text = { ja: string; en?: string };

export type FlowStep = { kind: 'asana' | 'breath' | 'meditation'; text: Text };
export type PracticeStep = { dir: 'ready' | 'in' | 'out' | 'hold' | 'watch'; open?: 'L' | 'R'; text: Text };
/** 枠の色分け。try=実践、science=体のしくみ、find=発見、yoga=ヨガの伝統、care=注意、plain=色を付けない（連盟の教育方針など）。 */
export type Tone = 'try' | 'science' | 'find' | 'yoga' | 'care' | 'plain';
/** 安全の案内の出し分け。know=知識、practice=一般の実践、special=その呼吸法だけの注意がある、measure=測定・体調。 */
export type PageKind = 'know' | 'practice' | 'special' | 'measure';
type Base = { id: string; levels: Level[]; sources: string[]; tone?: Tone; label?: Text; to?: string };
export type Block = Base & (
  | { type: 'route'; heading: Text; hint: Text; media: string; alt: Text; wide?: boolean; stops: { x: number; y: number; to?: [number, number]; name: Text; text: Text; media?: string }[] }
  | { type: 'emergency'; heading: Text; text: Text }
  | { type: 'note'; heading: Text; text: Text; media?: string; alt?: Text; caption?: Text }
  | { type: 'facts'; heading: Text; text: Text; facts: { value: Text; label: Text }[] }
  | { type: 'stages'; heading: Text; hint: Text; caption: Text; stages: { key: string; name: Text; tag: Text; text: Text }[] }
  | { type: 'flow'; heading: Text; steps: FlowStep[] }
  | { type: 'practice'; heading: Text; text: Text; media?: string; alt?: Text; visual: 'nostril' | 'wave' | 'square' | 'none'; catalogId: string; dose: Text; steps: PracticeStep[]; avoid: Text }
  | { type: 'observe'; heading: Text; text: Text }
  | { type: 'check'; question: Text; options: { text: Text; why: Text; correct?: boolean }[] }
);
export type TextbookPage = {
  id: string; assetId: string; theme: 'sky' | 'night' | 'leaf';
  chapter: Text; title: Text; lead: Text; hero?: string; heroAlt?: Text;
  fixed: string[]; blocks: Block[];
};

export const BOOK = data.book as Text;
/** 2026-12-26 に承認された11ページ。内容を変えたら、テストが止める。 */
export const APPROVED_PAGE_IDS: ReadonlySet<string> = new Set([...data.pages, ...(more.status === 'approved' ? more.pages : [])].map((p) => p.id));
const order = (id: string) => { const [a, b] = id.split('-').map(Number); return a * 100 + b; };
/**
  2026-12-28 18:51 に承認された改訂2。足す文章・色分け・安全の案内だけを revision-2.json に分けて置く。
  承認ずみの本文（pages.json と pages-additional.json）は1文字も変えない。
*/
type Insert = { page: string; after?: string; before?: string; blocks: Block[] };
export const REVISION = rev as unknown as {
  version: string; status: 'draft' | 'approved';
  kinds: Record<string, PageKind>; hooks: Record<string, { label: Text; text: Text }>;
  note: Record<'title' | 'easy' | 'stop' | 'call' | 'ask' | 'watch' | 'move' | 'guide' | 'common' | 'commonLink' | 'holdLink', Text>;
  /** もくじの紹介文。本文の書き出しが問いかけの答えになる教材だけ、別の文にする。 */
  teasers: Record<string, Text>;
  moveNote: string[]; avoid: Record<string, Text>; leadAfter: Record<string, string>;
  guide: Record<'title' | 'lead' | 'before' | 'own' | 'stop' | 'stopLead' | 'emergency' | 'number' | 'doctor' | 'doctorPages', Text>;
  doctorRefs: { page: string; text: Text }[]; tones: Record<string, Record<string, Tone>>; inserts: Insert[];
};
function revised(p: TextbookPage): TextbookPage {
  const blocks = [...p.blocks];
  for (const i of REVISION.inserts) if (i.page === p.id) {
    const at = blocks.findIndex((b) => b.id === (i.before ?? i.after));
    if (at < 0) throw new Error(`${p.id}: ${i.before ?? i.after}`);
    blocks.splice(i.before ? at : at + 1, 0, ...i.blocks);
  }
  return { ...p, blocks: blocks.map((b) => (b.type === 'practice' && REVISION.avoid[`${p.id}/${b.id}`] ? { ...b, avoid: REVISION.avoid[`${p.id}/${b.id}`] } : b)) };
}
/** 先に承認された11ページと、追加の14ページ（2026-12-26 に承認）を、章の順に並べ、改訂2を重ねる。 */
export const PAGES = ([...data.pages, ...more.pages] as unknown as TextbookPage[]).map(revised).sort((a, b) => order(a.id) - order(b.id));
export const SOURCES: Record<string, { title: string; url: string | null }> = { ...data.sources, ...more.sources, ...rev.sources };
export const SAFETY = data.safety as unknown as {
  stop: { ja: string[]; en: string[] }; emergency: { ja: string[]; en: string[] };
  /** 1 やめる ／ 2 119番 ／ 3 それ以外。どのページでも、この順で出す。 */
  then: Text[]; short: Text; ask: Text; call: Text; unsure: Text; sources: string[];
};

/** 訳が無いところは日本語を出す（空白にしない）。 */
export const say = (t: Text, lang: Lang): string => t[lang] ?? t.ja;

/** 一般向け（1）では専門の説明を出さない。専門（2）は、1の内容も含めて出す。 */
export function blocksFor(page: TextbookPage, level: Level): Block[] {
  return page.blocks.filter((b) => b.levels.includes(level));
}

export function sourcesOf(page: TextbookPage, level: Level): string[] {
  return [...new Set([...blocksFor(page, level).flatMap((b) => b.sources), ...SAFETY.sources])];
}

export function toneOf(page: TextbookPage, b: Block): Tone {
  const set = b.tone ?? REVISION.tones[page.id]?.[b.id];
  if (set) return set;
  if (moves(b)) return 'try';
  // 呼吸マネージャーの「説明できるようになろう」は、破線の枠と印で分けてあるので、色を付けない。
  if (b.type === 'check' || !b.levels.includes(1) || b.sources.every((s) => s === 'TX')) return 'plain';
  return 'science';
}

/**
  共通の注意（やめる目安・119番・始める前の相談）を、まとめて出す場所。はじめの練習の直前に、ページに1回だけ。
  知識のページと、119番の目安の一覧が本文にあるページ（4-9）では出さず、短い案内と安全ガイドへの案内にする。
*/
export function commonBefore(page: TextbookPage, blocks: Block[]): string | null {
  if (REVISION.kinds[page.id] === 'know' || page.blocks.some((b) => b.type === 'emergency')) return null;
  return blocks.find(moves)?.id ?? null;
}

/**
  それぞれの練習に付ける案内。
  line=短い案内と安全ガイド、first=すぐ前に共通の注意がある、ref=共通の注意への案内、
  hold=息を止める練習。やめる目安と119番の案内を、手順の前にもう一度出す。
*/
export type NoteSize = 'line' | 'first' | 'ref' | 'hold';
export function noteFor(page: TextbookPage, b: Block, blocks: Block[]): NoteSize | null {
  if (!moves(b)) return null;
  const first = commonBefore(page, blocks);
  if (!first) return 'line';
  if (b.type === 'practice' && b.steps.some((s) => s.dir === 'hold')) return 'hold';
  return b.id === first ? 'first' : 'ref';
}

/** 体を動かして呼吸を扱うページか。注意（やめる目安）を必ず付ける。 */
export const moves = (b: Block): boolean => b.type === 'practice' || b.type === 'flow' || b.type === 'observe';
export function needsSafety(page: TextbookPage): boolean {
  return page.blocks.some(moves);
}

/**
 * AI先生に渡す文章。承認した部品（"17-3/nadi" の形）だけを返す。
 * 何も承認していなければ空。確認問題は渡さない。
 */
export type TeacherChunk = { ref: string; assetId: string; heading: string; text: string; sources: string[] };
export function teacherChunks(approved: ReadonlySet<string>, lang: Lang = 'ja'): TeacherChunk[] {
  const out: TeacherChunk[] = [];
  for (const page of PAGES) for (const b of page.blocks) {
    const ref = `${page.id}/${b.id}`;
    if (!approved.has(ref) || b.type === 'check') continue;
    const lines: string[] = [];
    if ('text' in b) lines.push(say(b.text, lang));
    if (b.type === 'route') b.stops.forEach((s, i) => lines.push(`${i + 1}. ${say(s.name, lang)}：${say(s.text, lang)}`));
    if (b.type === 'stages') b.stages.forEach((s) => lines.push(`${say(s.name, lang)}：${say(s.text, lang)}`));
    if (b.type === 'facts') b.facts.forEach((f) => lines.push(`${say(f.label, lang)}：${say(f.value, lang)}`));
    if (b.type === 'flow' || b.type === 'practice') b.steps.forEach((s, i) => lines.push(`${i + 1}. ${say(s.text, lang)}`));
    if (b.type === 'practice') lines.push(say(b.dose, lang), say(b.avoid, lang));
    if (b.type === 'flow' || b.type === 'practice') lines.push(SAFETY.stop[lang].join('、'), ...SAFETY.then.map((t) => say(t, lang)), say(SAFETY.ask, lang));
    if (b.type === 'flow' || b.type === 'practice' || b.type === 'emergency') lines.push(`${say(SAFETY.call, lang)}：${SAFETY.emergency[lang].join('、')}`);
    out.push({ ref, assetId: page.assetId, heading: say(b.heading, lang), text: lines.join('\n'), sources: b.sources });
  }
  return out;
}
