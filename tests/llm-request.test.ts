/** 実際に公開する入口を、模擬のOpenAIで動かす試験。実通信は無い。 */
import { buildChatBody, DEFAULT_LLM_MODEL, resolveLlmModel, resolveReasoningEffort } from '../supabase/functions/_shared/llmRequest.ts';
import { lineRequest, load, webRequest, type Provider } from './ai-compare/harness.ts';

const eq = (a: unknown, b: unknown, m = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${m} ${JSON.stringify(a)} != ${JSON.stringify(b)}`); };
const answer = (text: string) => Response.json({ id: 'c', choices: [{ message: { content: text }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 5 } });
const opts = { sanitizeOps: false, sanitizeResources: false };

Deno.test('モデル名: 未設定なら gpt-6-luna、終了するモデルは設定に残っていても使わない', () => {
  eq(DEFAULT_LLM_MODEL, 'gpt-6-luna');
  for (const old of [undefined, '', ' ', 'gpt-4.1-mini-2025-04-14', 'gpt-4.1', 'gpt-4o', 'gpt-4o-mini', 'gpt-4o-mini-2024-07-18', 'chatgpt-4o-latest', 'gpt-3.5-turbo']) eq(resolveLlmModel(old), DEFAULT_LLM_MODEL, String(old));
  eq(resolveLlmModel('gpt-6.1-terra'), 'gpt-6.1-terra');
});
Deno.test('考える深さ: 既定は none。決まった語以外は使わない', () => {
  eq(resolveReasoningEffort(undefined), 'none'); eq(resolveReasoningEffort('low'), 'low'); eq(resolveReasoningEffort('とても'), 'none');
});
Deno.test('none 以外では temperature を付けない', () => {
  const base = { model: 'm', messages: [], maxOutputTokens: 1, temperature: 0.3 };
  eq('temperature' in buildChatBody({ ...base, effort: 'low' }), false);
  eq(buildChatBody({ ...base, effort: 'none' }).temperature, 0.3);
});
for (const name of ['ai-teacher-explanation', 'ai-teacher-explanation-preview', 'line-message-webhook']) {
  Deno.test(`${name}: 頼み方の決まりは _shared と同じ内容を持つ`, async () => {
    const src = await Deno.readTextFile(`supabase/functions/${name}/index.ts`);
    const shared = (await Deno.readTextFile('supabase/functions/_shared/llmRequest.ts')).trimEnd();
    const m = src.match(/\/\/ BEGIN inlined from \.\.\/_shared\/llmRequest\.ts[^\n]*\n\/\/[^\n]*\n([\s\S]*?)\n\/\/ END inlined/);
    eq(m?.[1] === shared, true, '内容が違う');
    if (/\?\?\s*["']gpt-|max_tokens:/.test(src)) throw new Error('古い書き方が残っている');
  });
}

const line = 'line-message-webhook';
const ask = async (name: string, provider: Provider, text = 'ヨガとは何ですか？', env = {}) => {
  const f = await load(name, provider, env, name === line ? 'paid' : 'free');
  try {
    const res = await f.call(name === line ? await lineRequest(text) : webRequest(text));
    const body = name === line ? null : await res.json();
    return { status: res.status, body, text: name === line ? f.replies[0] : body.text as string | null, replies: f.replies };
  } finally { f.restore(); }
};
for (const name of ['ai-teacher-explanation', line]) {
  Deno.test(`${name}: 新しい形で1回だけ送る（環境変数に旧モデルが残っていても）`, opts, async () => {
    const sent: Record<string, any>[] = [];
    const r = await ask(name, async (b) => { sent.push(b); return answer('ヨガは心と体の実践です。'); }, undefined, { AI_TEACHER_LLM_MODEL: 'gpt-4.1-mini-2025-04-14', LLM_MODEL: 'gpt-4o-mini' });
    eq(sent.length, 1); eq(sent[0].model, 'gpt-6-luna'); eq(sent[0].reasoning_effort, 'none');
    eq(sent[0].max_completion_tokens, name === line ? 400 : 800); eq('max_tokens' in sent[0], false);
    eq(sent[0].messages[0].role, 'developer'); eq(r.text, 'ヨガは心と体の実践です。');
  });
  Deno.test(`${name}: temperature を断られたら、外して1回だけ送り直す`, opts, async () => {
    const sent: Record<string, any>[] = [];
    const r = await ask(name, async (b) => { sent.push(b); return 'temperature' in b ? Response.json({ error: { param: 'temperature' } }, { status: 400 }) : answer('はい。'); });
    eq(sent.length, 2); eq(r.text, 'はい。');
  });
  for (const status of [400, 404, 429, 500]) Deno.test(`${name}: OpenAIが${status}なら再試行せず、旧モデルにも戻らない`, opts, async () => {
    const models: string[] = [];
    const r = await ask(name, async (b) => { models.push(b.model); return Response.json({ error: { message: 'x' } }, { status }); });
    eq(models, ['gpt-6-luna']); eq(r.status, 200);
    if (name === line) eq(typeof r.text, 'string'); else { eq(r.body.fallback, true); eq(r.body.reason, 'provider_error'); }
  });
  Deno.test(`${name}: 胸の痛みではOpenAIに送らず、安全の案内を返す`, opts, async () => {
    let calls = 0;
    const r = await ask(name, async () => { calls++; return answer('x'); }, '胸が痛いけどヨガをしてもいいですか？');
    eq(calls, 0); if (!r.text?.includes('医療')) throw new Error(String(r.text));
  });
  Deno.test(`${name}: 効果を断定する返事は新しいモデルでも通さない`, opts, async () => {
    const r = await ask(name, async () => answer('ヨガで病気は治ります。'));
    if (r.text?.includes('治ります')) throw new Error('通ってしまった');
  });
}
