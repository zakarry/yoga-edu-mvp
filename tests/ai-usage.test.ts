/** 上限と記録の試験。実際の入口を、模擬のOpenAIとDBで動かす。上限そのものの試験は tests/ai-limits/run.sh。 */
import { countsAsConsult } from '../supabase/functions/_shared/aiUsage.ts';
import { lineRequest, load, webRequest, type Provider } from './ai-compare/harness.ts';

const eq = (a: unknown, b: unknown, m = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m} ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
const opts = { sanitizeOps: false, sanitizeResources: false };
const usage = { prompt_tokens: 5000, prompt_tokens_details: { cached_tokens: 4000 }, completion_tokens: 200, completion_tokens_details: { reasoning_tokens: 0 } };
const say = (text: string): Provider => async () => Response.json({ choices: [{ message: { content: text } }], usage });
const LINE = 'line-message-webhook', WEB = 'ai-teacher-explanation';
const run = async (name: string, provider: Provider, claim?: unknown, text = 'ヨガとは何ですか？') => {
  const f = await load(name, provider, {}, name === LINE ? 'paid' : 'free', claim);
  try { const r = await f.call(name === LINE ? await lineRequest(text) : webRequest(text)); return { body: name === LINE ? null : await r.json(), ...f }; } finally { f.restore(); }
};
for (const name of [WEB, LINE]) {
  Deno.test(`${name}: 使った量だけを記録し、会話の中身は渡さない`, opts, async () => {
    const r = await run(name, say('ヨガは実践です。'));
    eq(r.finished.length, 1); eq(r.finished[0].p_status, 'succeeded'); eq(r.finished[0].p_model, 'gpt-6-luna');
    eq([r.finished[0].p_input, r.finished[0].p_cached, r.finished[0].p_output, r.finished[0].p_attempts], [5000, 4000, 200, 1]);
    if (/ヨガ/.test(JSON.stringify([r.finished, r.claims]))) throw new Error('会話の中身が渡っている');
  });
  Deno.test(`${name}: 失敗と、検査で止めた回答は、成功として数えない`, opts, async () => {
    eq((await run(name, async () => new Response('', { status: 500 }))).finished[0].p_status, 'failed');
    eq((await run(name, say('病気は治ります。'))).finished[0].p_status, 'rejected');
  });
  Deno.test(`${name}: 請求の有無を分けて伝え、送る前に最大額を渡す`, opts, async () => {
    const r = await run(name, say('はい')); eq(r.finished[0].p_billing, 'known');
    eq(r.claims[0].p_model, 'gpt-6-luna'); eq(r.claims[0].p_max_output, name === WEB ? 800 : 400);
    if (!(r.claims[0].p_max_input > (name === WEB ? 4000 : 400))) throw new Error('入力の見積もりが小さすぎる');
    eq((await run(name, async () => new Response('', { status: 429 }))).finished[0].p_billing, 'none');
    eq((await run(name, async () => { throw new Error('切断'); })).finished[0].p_billing, 'unknown');
  });
  Deno.test(`${name}: 送り直しは1回の相談のまま、送信回数を2と記録する`, opts, async () => {
    const r = await run(name, async (b) => 'temperature' in b ? Response.json({ error: { param: 'temperature' } }, { status: 400 }) : Response.json({ choices: [{ message: { content: 'はい' } }], usage }));
    eq(r.claims.length, 1); eq(r.finished[0].p_attempts, 2);
  });
  for (const reason of ['daily_limit', 'budget_stopped', 'duplicate', 'rate_limited']) Deno.test(`${name}: ${reason} ならOpenAIへ送らない`, opts, async () => {
    let calls = 0;
    const r = await run(name, async (b, i) => { calls++; return say('x')(b, i); }, { allowed: false, reason });
    eq(calls, 0); eq(r.finished.length, 0);
    if (name === WEB) eq(r.body.reason, reason); else eq(r.replies.length, reason === 'duplicate' ? 0 : 1);
  });
  Deno.test(`${name}: 上限に達していても、胸の痛みの案内は出る`, opts, async () => {
    const r = await run(name, say('x'), { allowed: false, reason: 'daily_limit' }, '胸が痛いけどヨガをしてもいいですか？');
    eq(r.claims.length, 0); if (!(name === WEB ? r.body.text : r.replies[0]).includes('医療')) throw new Error('案内が無い');
  });
  Deno.test(`${name}: 9ドルを超えたら（reduced）、回答の長さを半分にする`, opts, async () => {
    let max = 0; await run(name, async (b, i) => { max = b.max_completion_tokens; return say('はい')(b, i); }, { allowed: true, call_id: 'x', mode: 'reduced' });
    eq(max, name === WEB ? 400 : 200);
  });
  Deno.test(`${name}: 記録の決まりは _shared と同じ内容を持つ`, async () => {
    const src = await Deno.readTextFile(`supabase/functions/${name}/index.ts`);
    const m = src.match(/\/\/ BEGIN inlined from \.\.\/_shared\/aiUsage\.ts[^\n]*\n\/\/[^\n]*\n([\s\S]*?)\n\/\/ END inlined/);
    eq(m?.[1] === (await Deno.readTextFile('supabase/functions/_shared/aiUsage.ts')).trimEnd(), true);
  });
}
Deno.test('先生の確認への短い返事は、相談の回数に入れない', () => {
  eq(countsAsConsult('座って', '座ってしますか、立ってしますか？'), false);
  eq(countsAsConsult('座って', '座りましょう。'), true); eq(countsAsConsult('はい', undefined), true);
  eq(countsAsConsult('ヨガの八支則についてくわしく教えてほしい', '何を知りたいですか？'), true);
});
