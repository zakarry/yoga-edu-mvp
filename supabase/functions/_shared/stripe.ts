import type { Order, PaymentEvent, PaymentProvider } from './orders.ts';
import type { Ledger, LedgerQuery, Payment } from './reconcile.ts';
import { checkoutText } from './saleLegal.ts';

/*
  2026-12-26: Stripe とのつなぎ目（試作）。
  - カード番号は、Stripe の画面で入れてもらう。ここには届かない。
  - 設定が試験なら試験用の鍵（_test_）、本番なら本番用の鍵（_live_）でしか動かない。取り違えたら、支払いは始まらない。
  - 知らせ（Webhook）は、署名と時刻を確かめてから読む。
*/

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

/** 設定と合う鍵か。試験の設定に本番の鍵、本番の設定に試験の鍵を入れても動かさない。 */
export const fits = (key: string, live: boolean) => new RegExp(`^(sk|rk)_${live ? 'live' : 'test'}_[A-Za-z0-9]+$`).test(key);

export function stripeProvider(key: string, site: string, pendingMinutes: number, call: Fetch = fetch, live = false, /** この鍵が属するはずの口座（acct_）。違えば、支払いも返金も始めない。 */ ref: string | null = null): PaymentProvider {
  if (!fits(key, live)) throw new Error(live ? '本番用の鍵ではないため、動かしません。' : '試験用の鍵ではないため、動かしません。');
  let checked: Promise<void> | null = null;
  const mine = () => (checked ??= (async () => {
    if (ref === null) return;
    // 「この鍵の持ち主」を聞く。口座の番号を指定して聞くと、別の口座の鍵でも答えが返ることがある。
    const res = await call('https://api.stripe.com/v1/account', { method: 'GET', headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok || (await res.json())?.id !== ref) throw new Error('鍵と決済口座の組が違います。');
  })());
  const post = async (path: string, form: Record<string, string>, idempotency: string): Promise<Record<string, unknown>> => {
    await mine();
    const res = await call(`https://api.stripe.com/v1/${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Idempotency-Key': idempotency },
      body: new URLSearchParams(form).toString(),
    });
    // 返ってきた中身は、鍵や個人の情報を含むことがあるので、記録に残さない。
    if (!res.ok) throw new Error(`決済会社の応答が正しくありません（${res.status}）。`);
    return await res.json();
  };
  return {
    // 同じ注文からは、いつも同じ支払い画面を返す（押し直しで2つ作らない）。
    checkout: async (order, product) => {
      // 申込みの内容は、支払いのボタンのすぐ上にも出す。カード番号を入れる直前に、もう一度読めるようにする。
      const text = checkoutText(order);
      const s = await post('checkout/sessions', {
        mode: 'payment', locale: 'ja', 'payment_method_types[0]': 'card',
        client_reference_id: order.id, 'metadata[order_id]': order.id, 'payment_intent_data[metadata][order_id]': order.id,
        'line_items[0][quantity]': '1', 'line_items[0][price_data][currency]': order.currency,
        'line_items[0][price_data][unit_amount]': String(order.amount), 'line_items[0][price_data][product_data][name]': order.contract?.product.name ?? product.name,
        ...(text ? { 'line_items[0][price_data][product_data][description]': text.description, 'custom_text[submit][message]': text.note } : {}), submit_type: 'pay',
        expires_at: String(Math.floor(order.createdAt / 1000) + pendingMinutes * 60),
        success_url: `${site}/?entry=kentei&exam=paid`, cancel_url: `${site}/?entry=kentei&exam=back`,
      }, `checkout-${order.id}`);
      if (typeof s.url !== 'string' || !s.url.startsWith('https://checkout.stripe.com/')) throw new Error('支払いの画面を用意できませんでした。');
      return { url: s.url };
    },
    refund: async (order) => {
      if (!order.providerRef) throw new Error('取引の番号がありません。');
      await post('refunds', { payment_intent: order.providerRef, 'metadata[order_id]': order.id }, `refund-${order.providerRef}${order.refundTries ? `-${order.refundTries}` : ''}`);
    },
  };
}

type Charge = { id?: unknown; payment_intent?: unknown; amount?: unknown; amount_refunded?: unknown; currency?: unknown; status?: unknown; captured?: unknown; created?: unknown; livemode?: unknown; metadata?: { order_id?: unknown } };
/**
 * 照合のために、口座の入金と不審請求を読む。読むだけで、何も変えない。
 * 途中で1つでも取れなければ、全体を失敗にする（足りない記録で「食い違いなし」と言わないため）。
 */
export async function stripeLedger(key: string, live: boolean, ref: string, q: LedgerQuery, call: Fetch = fetch): Promise<Ledger> {
  if (!fits(key, live)) throw new Error('この設定で使える鍵ではありません。');
  const get = async (path: string, form: Record<string, string> = {}): Promise<Record<string, unknown>> => {
    const res = await call(`https://api.stripe.com/v1/${path}?${new URLSearchParams(form)}`, { method: 'GET', headers: { Authorization: `Bearer ${key}` } });
    if (!res.ok) throw new Error(`決済会社の応答が正しくありません（${res.status}）。`);
    return await res.json();
  };
  if ((await get('account')).id !== ref) throw new Error('鍵と決済口座の組が違います。');
  const all = async (path: string, form: Record<string, string>): Promise<Record<string, unknown>[]> => {
    const rows: Record<string, unknown>[] = [];
    for (let page = 0; page < 200; page += 1) {
      const r = await get(path, { ...form, limit: '100', ...(rows.length ? { starting_after: String(rows.at(-1)!.id) } : {}) });
      rows.push(...(r.data as Record<string, unknown>[]));
      if (r.has_more !== true) return rows;
    }
    throw new Error('記録が多すぎて、最後まで読めませんでした。');
  };
  const span = { 'created[gte]': String(Math.floor(q.from / 1000)), 'created[lt]': String(Math.floor(q.to / 1000)) };
  const toPayment = (raw: unknown): Payment[] => {
    const c = raw as Charge;
    if (c.status !== 'succeeded' || c.captured !== true || c.livemode !== live || typeof c.payment_intent !== 'string') return [];
    const id = c.metadata?.order_id;
    return [{ ref: c.payment_intent, orderId: typeof id === 'string' && /^[0-9a-f-]{36}$/.test(id) ? id : null, amount: Number(c.amount), refunded: Number(c.amount_refunded), currency: String(c.currency), at: Number(c.created) * 1000 }];
  };
  const payments = (await all('charges', span)).flatMap(toPayment);
  const disputes = (await all('disputes', { 'created[gte]': span['created[gte]'] })).flatMap((d) => (typeof d.payment_intent === 'string' ? [{ ref: d.payment_intent, status: String(d.status) }] : []));
  // 期間の外でも、返金待ち・未解決・不審請求のあるものは、1件ずつ見る。
  const have = new Set(payments.map((p) => p.ref));
  for (const pi of new Set([...q.refs, ...disputes.map((d) => d.ref)])) if (!have.has(pi)) payments.push(...(await all('charges', { payment_intent: pi })).flatMap(toPayment));
  return { payments, disputes };
}

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
/** 長さと中身を、かかる時間に差が出ないように比べる。 */
function same(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

/** 知らせの署名を確かめる。5分より古い知らせは、使い回しを防ぐために断る。 */
export async function verifySignature(body: string, header: string | null, secret: string, now: number): Promise<boolean> {
  const parts = (header ?? '').split(',').map((x) => x.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1] ?? '';
  if (!secret || !/^\d+$/.test(t) || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`)));
  return parts.some(([k, v]) => k === 'v1' && v !== undefined && same(want, v));
}

type StripeEvent = { id?: unknown; type?: unknown; created?: unknown; livemode?: unknown; data?: { object?: Record<string, unknown> } };
/** Stripe の知らせを、共通の形に直す。関係のない知らせは null。 */
export function toPaymentEvent(raw: unknown, accountId: string, live = false): PaymentEvent | null {
  const e = raw as StripeEvent;
  const o = e?.data?.object;
  if (!o || typeof e.id !== 'string' || typeof e.created !== 'number' || e.livemode !== live) return null;
  const meta = o.metadata as Record<string, unknown> | undefined;
  const orderId = meta?.order_id;
  if (typeof orderId !== 'string' || !/^[0-9a-f-]{36}$/.test(orderId)) return null;
  const ref = typeof o.payment_intent === 'string' ? o.payment_intent : '';
  const make = (type: PaymentEvent['type'], amount: unknown): PaymentEvent => ({ id: e.id as string, accountId, ...(typeof o.customer === 'string' ? { customerRef: o.customer } : {}), type, orderId, ref, amount: o.currency === 'jpy' && typeof amount === 'number' ? amount : 0, at: (e.created as number) * 1000 });
  switch (e.type) {
    // 後払い（コンビニなど）は、この時点ではまだ支払われていない。
    case 'checkout.session.completed': return o.payment_status === 'paid' ? make('paid', o.amount_total) : null;
    case 'checkout.session.async_payment_succeeded': return make('paid', o.amount_total);
    case 'checkout.session.async_payment_failed': return make('failed', o.amount_total);
    case 'checkout.session.expired': return make('expired', o.amount_total);
    // 返金を頼んだときに付けた注文の番号が、返金の記録に入っている。
    case 'refund.failed': return make('refund_failed', o.amount);
    case 'charge.refunded': return make('refunded', o.amount_refunded);
    default: return null;
  }
}
export type { Order };
