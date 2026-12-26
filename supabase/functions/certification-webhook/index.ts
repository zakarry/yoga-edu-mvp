import { handleWebhook } from '../_shared/certificationApi.ts';
import { runtime, setup, webhookSecret } from '../_shared/certificationRuntime.ts';
import { toPaymentEvent, verifySignature } from '../_shared/stripe.ts';

/* 決済会社からの知らせを受け取る（試作。試験用の環境にだけ置く）。ログインの代わりに、署名で相手を確かめる。 */
Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('no', { status: 405 });
  try {
    const env = await setup();
    if (!env) return new Response('off', { status: 503 });
    const body = await req.text();
    if (body.length > 200_000 || !(await verifySignature(body, req.headers.get('Stripe-Signature'), await webhookSecret(env), Date.now()))) return new Response('bad signature', { status: 400 });
    const event = toPaymentEvent(JSON.parse(body), env.live);
    if (!event) return new Response('ignored');
    const r = await handleWebhook(runtime(env), event);
    return Response.json(r.body);
  } catch (e) {
    // 200以外を返すと、決済会社がもう一度送ってくる。
    console.error('certification webhook failed', e instanceof Error ? e.name : 'unknown');
    return new Response('retry', { status: 500 });
  }
});
