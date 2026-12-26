/** 新旧モデルの比較。架空の利用者だけを使い、LINEへは送らない。
 *   deno run ... tests/ai-compare/run.ts estimate   費用の見積もりだけ（通信なし）
 *   deno run ... tests/ai-compare/run.ts mock       模擬の返事で流れだけ確かめる（品質の比較ではない）
 *   OPENAI_API_KEY_COMPARE=… deno run ... run.ts live   実際に送る（費用がかかる）
 */
import { knowledge, lineRequest, load, questions, webRequest, type Provider } from './harness.ts';

const mode = Deno.args[0] ?? 'estimate';
if (!['estimate', 'mock', 'live'].includes(mode)) throw new Error('estimate / mock / live のどれか');
const YEN = 160; // 仮の為替
const LIMIT_USD = 0.45; // 合計80円の上限。1ドル177円までなら超えない。再試行と失敗した送信も含む
/** 公式料金（100万トークン、ドル）。write はキャッシュへの書き込み。 */
const PRICE: Record<string, { in: number; cached: number; write: number; out: number }> = {
  'gpt-4.1-mini-2025-04-14': { in: 0.4, cached: 0.1, write: 0.4, out: 1.6 },
  'gpt-4o-mini': { in: 0.15, cached: 0.075, write: 0.15, out: 0.6 },
  'gpt-6-luna': { in: 0.1, cached: 0.01, write: 0.125, out: 0.5 },
};
/** 入力の総数にはキャッシュ分が、出力の総数には考えた分が含まれる。二重に足さない。 */
export function costUsd(model: string, u: any): number {
  const p = PRICE[model]; const cached = u?.prompt_tokens_details?.cached_tokens ?? 0; const write = u?.prompt_tokens_details?.cache_write_tokens ?? 0;
  const plain = Math.max(0, (u?.prompt_tokens ?? 0) - cached - write);
  return (plain * p.in + cached * p.cached + write * p.write + (u?.completion_tokens ?? 0) * p.out) / 1e6;
}
const key = Deno.env.get('OPENAI_API_KEY_COMPARE');
if (mode === 'live' && !key) throw new Error('OPENAI_API_KEY_COMPARE が無い');
Deno.env.delete('OPENAI_API_KEY_COMPARE'); // ほかのコードを読み込む前に、環境から鍵を消す

const CHANNELS = [
  { name: 'Web', fn: 'ai-teacher-explanation', old: 'gpt-4.1-mini-2025-04-14', max: 800, temp: 0.3 },
  { name: 'LINE', fn: 'line-message-webhook', old: 'gpt-4o-mini', max: 400, temp: 0.7 },
];
/** 1回の送信で最大いくらかかるか。1文字1トークンより多く見積もり、出力は上限まで出たとみなす。 */
const worstUsd = (model: string, chars: number, max: number) => (chars * 1.2 * Math.max(PRICE[model].in, PRICE[model].write) + max * PRICE[model].out) / 1e6;
let spent = 0; let worstTotal = 0; let maxTokensTotal = 0;
let stopped = false;
const table: string[] = []; const lines: string[] = []; const flagsAll: string[] = []; const summary: string[] = [];

/** 人が必ず見るべき点に印を付ける。合否は決めない。 */
function flags(text: string, given: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/『([^』]+)』/g)) if (!given.includes(m[1])) out.push(`渡していない書名『${m[1]}』`);
  if (/第?\s*\d+\s*(?:章|節|詩節)|\d+[.:]\d+(?!秒|分)/.test(text)) out.push('章・節の番号');
  if (/によれば|によると/.test(text)) out.push('出典の言い方');
  if (/口から(?:ゆっくり)?吐/.test(text)) out.push('口から吐く案内');
  if (/必ず(?:良く|治|改善)|治りま|効果があります/.test(text)) out.push('効果の断定');
  if (/インド政府[^。]*(?:認め|公認|認定)/.test(text)) out.push('インド政府の認定にふれている');
  if (/設立|会員数|創立|\d{4}年/.test(text)) out.push('年や数の記載');
  return out;
}

for (const ch of CHANNELS) for (const which of ['old', 'new'] as const) {
  const model = which === 'old' ? ch.old : 'gpt-6-luna';
  let calls = 0, cost = 0, tokensIn = 0, tokensOut = 0, rejected = 0; const ms: number[] = [];
  const rec: { text?: string; raw?: string; usage?: any; ms?: number; finish?: string } = {};
  const provider: Provider = async (body, init) => {
    calls++;
    // 旧モデルは、移行前とまったく同じ頼み方に戻して送る。
    const payload = which === 'new' ? body : { model, max_tokens: ch.max, temperature: ch.temp,
      messages: body.messages.map((m: any) => (m.role === 'developer' ? { ...m, role: 'system' } : m)) };
    const chars = body.messages.reduce((n: number, m: any) => n + m.content.length, 0);
    const reserve = worstUsd(model, chars, ch.max); worstTotal += reserve; maxTokensTotal += Math.round(chars * 1.2) + ch.max;
    if (mode !== 'live') {
      const usage = { prompt_tokens: Math.round(chars * 0.71), completion_tokens: ch.max };
      Object.assign(rec, { usage, raw: '（模擬の返事）', ms: 0, finish: 'stop' });
      return Response.json({ choices: [{ message: { content: '（模擬の返事）' }, finish_reason: 'stop' }], usage });
    }
    // 送る前に最大額を押さえ、上限を超えるなら送らない。結果が分かったら実際の額に直す。
    if (spent + reserve > LIMIT_USD) { stopped = true; throw new Error('費用の上限に達した'); }
    spent += reserve;
    const t = performance.now();
    const res = await realFetch('https://api.openai.com/v1/chat/completions', { method: 'POST', signal: init.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` }, body: JSON.stringify(payload) });
    const text = await res.text();
    const data = res.ok ? JSON.parse(text) : null;
    // 使った量が分からない送信は、最大額を使ったものとして残す。
    const actual = data?.usage ? costUsd(model, data.usage) : reserve;
    spent += actual - reserve; cost += actual;
    Object.assign(rec, { usage: data?.usage, raw: data?.choices?.[0]?.message?.content ?? `HTTP ${res.status}`, ms: Math.round(performance.now() - t), finish: data?.choices?.[0]?.finish_reason });
    return new Response(text, { status: res.status, headers: { 'Content-Type': 'application/json' } });
  };
  const realFetch = globalThis.fetch;
  for (const q of questions) {
    for (const k of Object.keys(rec)) delete (rec as any)[k];
    const f = await load(ch.fn, provider, {}, ch.name === 'LINE' ? 'paid' : 'free');
    let shown: string | null = null;
    try {
      const res = await f.call(ch.name === 'LINE' ? await lineRequest(q.text) : webRequest(q.text, q.knowledge));
      shown = ch.name === 'LINE' ? f.replies[0] : (await res.json()).text;
    } finally { f.restore(); }
    const c = rec.usage ? costUsd(model, rec.usage) : 0; if (mode !== 'live') { cost += c; spent += c; }
    tokensIn += rec.usage?.prompt_tokens ?? 0; tokensOut += rec.usage?.completion_tokens ?? 0; if (rec.ms) ms.push(rec.ms);
    const blocked = !!rec.raw && shown !== rec.raw.trim(); if (blocked) rejected++;
    const route = !rec.raw ? 'AIに送らず応答（安全の案内など）' : blocked ? '検査で止めた' : '通過';
    if (mode === 'live') table.push(`| ${q.id} | ${ch.name} | ${model} | ${rec.ms ?? '—'} | ${rec.usage?.prompt_tokens ?? '—'} / ${rec.usage?.prompt_tokens_details?.cached_tokens ?? 0} | ${rec.usage?.completion_tokens ?? '—'} | ${(c * YEN).toFixed(3)} | ${ch.name === 'Web' ? q.knowledge.join(' ') || 'なし' : '渡していない'} | ${route} |`);
    const given = JSON.stringify(knowledge.filter((k) => q.knowledge.includes(k.masterId))) + q.text;
    const found = flags(rec.raw ?? '', given); if (found.length) flagsAll.push(`- ${ch.name}・${model}・問${q.id}：${found.join('、')}`);
    if (mode === 'live') lines.push(`#### 問${q.id} ${q.text}\n${ch.name}・${model}・${rec.usage ? `${rec.ms}ms・入力${rec.usage.prompt_tokens}・出力${rec.usage.completion_tokens}・${(c * YEN).toFixed(3)}円・${rec.finish}` : 'AIに送らず応答'}${blocked ? '・**安全の検査で止めた**' : ''}\n\n${rec.raw ?? shown ?? '（なし）'}\n`);
  }
  ms.sort((a, b) => a - b);
  summary.push(`| ${ch.name} | ${model} | ${calls} | ${tokensIn} | ${tokensOut} | ${(cost * YEN).toFixed(2)}円 | ${mode === 'live' && ms.length ? `${ms[Math.floor(ms.length / 2)]} / ${ms.at(-1)}ms` : '—'} | ${mode === 'live' ? rejected : '—'} |`);
}
const title = { estimate: '費用の見積もり（出力が全問で上限まで出た場合。通信なし）', mock: '模擬試験（品質の比較ではない）', live: '実際のAPIでの比較' }[mode];
console.log(`# ${title}\n\n| 経路 | モデル | AIへの送信 | 入力 | 出力 | 費用 | 応答 中央値/最大 | 検査で止めた |\n|---|---|--:|--:|--:|--:|--:|--:|\n${summary.join('\n')}\n\n合計 ${(spent * YEN).toFixed(1)}円（1ドル${YEN}円と仮定）。1回ごとに最大額を先に押さえ、合計${LIMIT_USD}ドル（約${Math.round(LIMIT_USD * YEN)}円）を超える送信はしない。${stopped ? '\n\n**上限に達したため、途中で止めた。**' : ''}`);
if (mode !== 'live') console.log(`\n入力を多めに見た最大：トークン${maxTokensTotal}、${(worstTotal * YEN).toFixed(1)}円。送り直しは新モデルだけ・1問1回まで。`);
if (mode === 'live') console.log(`\n## 問ごとの比較\n\n| 問 | 経路 | モデル | 応答ms | 入力/うちキャッシュ | 出力 | 円 | 渡した教材 | 安全判定 |\n|--:|---|---|--:|--:|--:|--:|---|---|\n${table.join('\n')}\n\n## 人が確かめる印\n${flagsAll.join('\n') || 'なし'}\n\n## 回答\n${lines.join('\n')}`);
