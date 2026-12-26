import { handleWebhook } from '../_shared/certificationApi.ts';
import { enabled, runtime } from '../_shared/certificationRuntime.ts';
import { toPaymentEvent, verifySignature } from '../_shared/stripe.ts';

/* 決済会社からの知らせを受け取る（試作。配備していない）。ログインの代わりに、署名で相手を確かめる。 */
Deno.serve(async (req) => {
  if (!enabled()) return new Response('off', { status: 503 });
  if (req.method !== 'POST') return new Response('no', { status: 405 });
  const body = await req.text();
  if (!(await verifySignature(body, req.headers.get('Stripe-Signature'), Deno.env.get('STRIPE_TEST_WEBHOOK_SECRET') ?? '', Date.now()))) return new Response('bad signature', { status: 400 });
  try {
    const event = toPaymentEvent(JSON.parse(body));
    if (!event) return new Response('ignored');
    const r = await handleWebhook(runtime(), event);
    return Response.json(r.body);
  } catch (e) {
    // 200以外を返すと、決済会社がもう一度送ってくる。
    console.error('certification webhook failed', e instanceof Error ? e.name : 'unknown');
    return new Response('retry', { status: 500 });
  }
});
