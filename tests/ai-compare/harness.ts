/** 本番と同じ入口（index.ts）を、偽の会員・偽のDBで動かす。LINEへは一切送らない。
 * OpenAIへの通信だけを provider に渡す（模擬の返事か、実際の通信かは呼び出し側が決める）。 */
import data from './questions.json' with { type: 'json' };

export type Provider = (body: Record<string, any>, init: RequestInit) => Promise<Response>;
export interface Loaded { call: (req: Request) => Promise<Response>; replies: string[]; finished: Record<string, any>[]; claims: Record<string, any>[]; restore: () => void }

const BASE = 'https://ai-compare.invalid';
const FAKE = '00000000-0000-4000-8000-000000000001';
const SECRET = 'fixture-channel-secret';
let seq = 0;

export async function load(name: string, provider: Provider, env: Record<string, string | undefined> = {}, tier = 'free', claim: unknown = { allowed: true, call_id: 'fixture', mode: 'normal', limit: 5, remaining: 4 }): Promise<Loaded> {
  const finished: Record<string, any>[] = []; const claims: Record<string, any>[] = [];
  const all: Record<string, string | undefined> = {
    SUPABASE_URL: BASE, SUPABASE_ANON_KEY: 'fixture', SUPABASE_SERVICE_ROLE_KEY: 'fixture', OPENAI_API_KEY: 'fixture',
    LINE_MESSAGING_CHANNEL_SECRET: SECRET, LINE_CHANNEL_ACCESS_TOKEN: 'fixture',
    AI_TEACHER_LLM_MODEL: undefined, LLM_MODEL: undefined, AI_TEACHER_REASONING_EFFORT: undefined, LLM_REASONING_EFFORT: undefined, ...env,
  };
  const before = Object.fromEntries(Object.keys(all).map((k) => [k, Deno.env.get(k)]));
  const put = (values: Record<string, string | undefined>) => {
    for (const [k, v] of Object.entries(values)) v === undefined ? Deno.env.delete(k) : Deno.env.set(k, v);
  };
  put(all);
  const serve = Deno.serve; const realFetch = globalThis.fetch;
  const replies: string[] = [];
  const seen = new Set<string>();
  let handler: ((r: Request) => Response | Promise<Response>) | undefined;
  Deno.serve = ((fn: typeof handler) => { handler = fn; return {}; }) as unknown as typeof Deno.serve;
  globalThis.fetch = async (input: any, init: any = {}) => {
    const url = String(input instanceof Request ? input.url : input);
    if (url === 'https://api.openai.com/v1/chat/completions') return provider(JSON.parse(String(init.body)), init);
    if (url === 'https://api.line.me/v2/bot/message/reply') { replies.push(JSON.parse(String(init.body)).messages[0].text); return Response.json({}); }
    if (!url.startsWith(BASE)) throw new Error(`想定外の通信: ${url}`);
    if (url.includes('/auth/v1/user')) return Response.json({ id: FAKE });
    if (url.includes('/rpc/lookup_teacher_explanation')) return Response.json(data.knowledge);
    if (url.includes('/rpc/claim_ai_teacher_llm_call')) return Response.json({ allowed: true });
    if (url.includes('/rpc/claim_ai_call')) { claims.push(JSON.parse(String(init.body))); return Response.json(claim); }
    if (url.includes('/rpc/finish_ai_call')) { finished.push(JSON.parse(String(init.body))); return Response.json(null); }
    if (url.includes('/rest/v1/profiles')) return Response.json({ membership_tier: tier });
    if (url.includes('/rest/v1/line_webhook_events')) {
      if (env.FIXTURE_NO_EVENT_TABLE) return Response.json({ code: 'PGRST205', message: 'no table' }, { status: 404 });
      const id = JSON.parse(String(init.body)).event_id;
      if (seen.has(id)) return Response.json({ code: '23505', message: 'duplicate' }, { status: 409 });
      seen.add(id); return new Response(null, { status: 201 });
    }
    if (url.includes('/rest/v1/line_identities')) return Response.json({ user_id: FAKE });
    if (url.includes('/rest/v1/line_ai_messages')) return new Response(null, { status: init.method === 'POST' ? 201 : 200, headers: { 'content-range': env.FIXTURE_RATE_LIMITED ? '*/5' : '*/0' } });
    return Response.json(null);
  };
  await import(`../../supabase/functions/${name}/index.ts?run=${++seq}`);
  if (!handler) throw new Error('入口が登録されていない');
  return { call: async (r) => await handler!(r), replies, finished, claims, restore: () => { Deno.serve = serve; globalThis.fetch = realFetch; put(before); } };
}

export function webRequest(text: string, knowledge: string[] = []): Request {
  const items = knowledge.map((id) => data.knowledge.find((k) => k.masterId === id)!)
    .map((k) => ({ title: k.title, category: k.category, content: k.publicContent }));
  return new Request(BASE, { method: 'POST', headers: { Authorization: 'Bearer fixture', 'Content-Type': 'application/json' }, body: JSON.stringify({
    userMessage: text, knowledge: items, turns: [],
    persona: { name: 'テスト先生', personality: 'おだやか', specialty: '呼吸と瞑想', teachingLanguage: 'ja' },
    sessionContext: { requestedMinutes: null, requestedType: null, requestedStyle: null, explanationPreference: 'ふつう', cuePreference: 'ふつう', praisePreference: 'ふつう', practiceSummary: { totalSessions: 3, favoriteTypes: ['pranayama'], preferredStyle: null } },
  }) });
}

export async function lineRequest(text: string, eventId = `fixture-${++seq}`, badSignature = false): Promise<Request> {
  const body = JSON.stringify({ events: [{ type: 'message', webhookEventId: eventId, replyToken: 'fixture', source: { userId: 'Ufixture' }, message: { type: 'text', text } }] });
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body)));
  if (badSignature) sig[0] ^= 1;
  return new Request(BASE, { method: 'POST', headers: { 'X-Line-Signature': btoa(String.fromCharCode(...sig)) }, body });
}
export const questions = data.questions;
export const knowledge = data.knowledge;
