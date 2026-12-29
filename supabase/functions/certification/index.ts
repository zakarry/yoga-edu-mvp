import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { handleRequest, type Caller } from '../_shared/certificationApi.ts';
import { reconcileAll } from '../_shared/reconcile.ts';
import { dailyKey, keyed, runtime, setup, tester } from '../_shared/certificationRuntime.ts';

/* 検定の受付（試作。試験用の環境にだけ置く）。中身は _shared/certificationApi.ts。 */

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function caller(req: Request): Promise<Caller | null> {
  const auth = req.headers.get('Authorization') ?? '';
  const token = auth.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return null;
  const client = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: { user }, error } = await client.auth.getUser(token);
  if (error || !user) return null;
  const { data: profile } = await client.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
  let mfa = false;
  try {
    // 本物かどうかは、上の getUser で確かめてある。ここでは追加の認証が済んだ印だけを読む。
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    mfa = JSON.parse(atob(part.padEnd(Math.ceil(part.length / 4) * 4, '='))).aal === 'aal2';
  } catch { /* 読めなければ、済んでいないとする。 */ }
  // メールやLINEの番号そのものは渡さない。登録し直したときに、24時間の待ち時間を引き継ぐためだけに使う。
  const logins = [user.email?.trim().toLowerCase(), ...(user.identities ?? []).map((i) => `${i.provider}:${i.id}`)].filter((x): x is string => !!x);
  return { id: user.id, admin: profile?.is_admin === true, mfa, keys: await Promise.all(logins.map((x) => keyed('login', x))) };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const text = await req.text();
    // 問題の登録だけは長くなる。
    if (text.length > 24_000) return json({ error: '送られた内容が正しくありません。' }, 400);
    let body: unknown;
    try { body = JSON.parse(text); } catch { return json({ error: '送られた内容が正しくありません。' }, 400); }
    const env = await setup();
    // 規約と特商法表示は、受付を始める前でも読める（決済会社の審査で確かめてもらうため）。申し込めるかどうかは別に決める。
    if ((body as { action?: unknown } | null)?.action === 'legal') {
      const r = await handleRequest(runtime(env ?? { payments: 'stand_in', site: '', live: true }), null, body);
      return json(r.status === 200 ? { ...(r.body as object), open: env !== null && (r.body as { open: boolean }).open } : r.body, r.status);
    }
    if (!env) return json({ error: '準備中です。' }, 503);
    // 毎日の照合。DBの予定表（pg_cron）だけが、合い言葉を付けて呼ぶ。返すのは件数だけ。
    const daily = req.headers.get('X-Cert-Daily');
    if (daily !== null) return await dailyKey(daily) ? json({ runs: await reconcileAll(runtime(env), null) }) : json({ error: 'この操作はできません。' }, 403);
    const who = await caller(req);
    const action = String((body as { action?: unknown } | null)?.action ?? '');
    // 未登録の受験は、本番で動かしているときだけ。アドレスは残さず、照合用の値だけを使う。
    if (action.startsWith('guest.') && action !== 'guest.claim' && env.live) {
      const from = req.headers.get('x-forwarded-for')?.split(',')[0].trim();
      const r = await handleRequest(runtime(env), null, body, from ? await keyed('visitor', from) : '');
      return json(r.body, r.status);
    }
    // 試験中は、番号の照会のほかは、登録した架空の利用者だけが使える。
    if (env.live) { if (!who && (body as { action?: unknown } | null)?.action !== 'verify') return json({ error: 'ログインしてください。' }, 401); }
    else if (who ? !(await tester(who.id)) : (body as { action?: unknown } | null)?.action !== 'verify') return json({ error: '試験中のため、ご利用いただけません。' }, who ? 403 : 401);
    const r = await handleRequest(runtime(env), who, body);
    return json(r.body, r.status);
  } catch (e) {
    // 答えや会員の番号は記録に残さない。
    console.error('certification failed', e instanceof Error ? e.name : 'unknown');
    return json({ error: '今は受け付けられません。少し待ってから、もう一度お試しください。' }, 500);
  }
});
