import { handleWebhook } from '../_shared/certificationApi.ts';
import { runtime, setup, signer } from '../_shared/certificationRuntime.ts';
import { toPaymentEvent } from '../_shared/stripe.ts';

/* 決済会社からの知らせを受け取る（試作。試験用の環境にだけ置く）。ログインの代わりに、署名で相手を確かめる。 */
Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('no', { status: 405 });
  try {
    const env = await setup();
    if (!env) return new Response('off', { status: 503 });
    const body = await req.text();
    // 口座ごとに署名の鍵が違う。通った鍵の口座からの知らせとして扱う。
    const account = body.length > 200_000 ? null : await signer(env, body, req.headers.get('Stripe-Signature'));
    if (!account) return new Response('bad signature', { status: 400 });
    const event = toPaymentEvent(JSON.parse(body), account, env.live);
    if (!event) return new Response('ignored');
    const r = await handleWebhook(runtime(env), event);
    return Response.json(r.body);
  } catch (e) {
    // 200以外を返すと、決済会社がもう一度送ってくる。
    console.error('certification webhook failed', e instanceof Error ? e.name : 'unknown');
    return new Response('retry', { status: 500 });
  }
});
