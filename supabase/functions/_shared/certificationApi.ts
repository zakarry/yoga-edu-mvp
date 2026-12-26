import {
  CertificationError, issueCredential, publicResult, readQuestion, regradeQuestion, saveAnswer, startAttempt, submitAttempt, usableEntitlement, verifyCredential, voidAttempt,
  type Env,
} from './certification.ts';
import { OrderError, handlePaymentEvent, placeOrder, quote, requestRefund, type OrderEnv, type OrderStore, type PaymentEvent, type PaymentProvider } from './orders.ts';

/*
  2026-12-26: 検定の受付の窓口（試作）。画面は、ここにだけ頼む。DBには触れない。
  - だれの操作かは、ログインの記録（JWT）だけで決める。画面から送られた会員の番号は使わない。
  - 金額・点数・合否・時刻は、画面から受け取らない。
  - 正答・問題の番号・分野・必須かどうかは、画面へ返さない。
*/

export interface Caller { id: string; admin: boolean; mfa: boolean }
export interface Scope { store: Env['store']; orders: OrderStore; attention: () => Promise<unknown[]> }
export interface Deps {
  /** 1人の操作を1つずつ順に行い、途中で失敗したら全部を元に戻す。 */
  locked<T>(who: string, work: (s: Scope) => Promise<T>): Promise<T>;
  pay: PaymentProvider;
  now: () => number;
  random: () => number;
  newId: () => string;
}
export interface Reply { status: number; body: unknown }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
class Bad extends Error {}
const id = (v: unknown): string => { if (typeof v !== 'string' || !UUID.test(v)) throw new Bad(); return v; };
const name = (v: unknown): string => { if (typeof v !== 'string' || !/^[a-z][a-z0-9_-]{1,39}$/.test(v)) throw new Bad(); return v; };
const int = (v: unknown): number => { if (!Number.isInteger(v) || (v as number) < 0 || (v as number) > 1000) throw new Bad(); return v as number; };
const words = (v: unknown): string => { if (typeof v !== 'string' || !v.trim() || v.length > 500) throw new Bad(); return v.trim(); };

type Handler = (env: OrderEnv, b: Record<string, unknown>, who: Caller, s: Scope) => Promise<unknown>;

const MEMBER: Record<string, Handler> = {
  quote: async (env, b, who) => {
    const q = await quote(env, who.id, name(b.product));
    return { product: q.product.id, name: q.product.name, amount: q.price.amount, general: q.general, member: q.memberAllowed, memberAmount: q.memberAmount, attempts: q.product.attempts, days: q.product.windowDays };
  },
  order: async (env, b, who) => {
    // 最後の確認画面を見て「申し込む」を押した人だけ。見せた金額と違えば、申し込まずに知らせる。
    const product = name(b.product);
    const q = await quote(env, who.id, product);
    if (b.shownAmount !== q.price.amount) return { changed: true, amount: q.price.amount };
    const { order, url } = await placeOrder(env, who.id, product);
    return { order: order.id, url };
  },
  status: async (env, b, who) => {
    const track = name(b.track);
    const r = await usableEntitlement(env, who.id, track);
    const attempts = await env.store.attempts(who.id, track);
    return {
      left: r.left, until: r.right?.expiresAt ?? null, reason: r.reason,
      open: attempts.some((a) => a.submittedAt === null && env.now() < a.endsAt),
      passed: attempts.find((a) => a.voided === null && a.result?.passed)?.id ?? null,
    };
  },
  start: async (env, b, who) => {
    const a = await startAttempt(env, who.id, name(b.track));
    return { attempt: a.id, total: a.items.length, endsAt: a.endsAt, now: env.now(), answered: a.items.flatMap((x, i) => (x.picked === null ? [] : [i])) };
  },
  question: (env, b, who) => readQuestion(env, id(b.attempt), who.id, int(b.index)),
  answer: async (env, b, who) => { await saveAnswer(env, id(b.attempt), who.id, int(b.index), int(b.choice)); return { saved: true }; },
  submit: async (env, b, who) => {
    const r = await submitAttempt(env, id(b.attempt), who.id);
    const a = (await env.store.attempt(id(b.attempt)))!;
    const [q, p] = [await env.store.qualification(a.track), await env.store.policy(a.track, a.policyVersion)];
    return publicResult(r, q?.study, p?.passRate, p?.safety.field);
  },
  certificate: async (env, b, who) => {
    const c = await issueCredential(env, id(b.attempt), who.id);
    const q = await env.store.qualification(c.track);
    return { number: c.number, name: q?.name, certifier: q?.certifier, issuedAt: c.issuedAt };
  },
};

/** 運営の操作。管理者で、追加の認証も済んだ人だけ。 */
const STAFF: Record<string, Handler> = {
  'staff.attention': async (_env, _b, _who, s) => ({ orders: await s.attention() }),
  'staff.refund': async (env, b) => { await requestRefund(env, id(b.order), b.force === true); return { asked: true }; },
  'staff.void': async (env, b, who) => { await voidAttempt(env, id(b.attempt), who.id, words(b.reason)); return { voided: true }; },
  'staff.regrade': async (env, b, who) => {
    const changed = await regradeQuestion(env, id(b.question), int(b.version), who.id, words(b.reason));
    return { changed: changed.length, nowPassed: changed.filter((x) => x.nowPassed).length };
  },
};

const envOf = (d: Deps, s: Scope): OrderEnv => ({ store: s.store, orders: s.orders, pay: d.pay, now: d.now, random: d.random, newId: d.newId });
/** あとでやり直せるものは409、できないものは400。 */
const LATER = new Set(['conflict', 'too_soon']);

export async function handleRequest(d: Deps, who: Caller | null, body: unknown): Promise<Reply> {
  const b = (body && typeof body === 'object' && !Array.isArray(body) ? body : {}) as Record<string, unknown>;
  const action = typeof b.action === 'string' ? b.action : '';
  try {
    // 番号の確認だけは、だれでもできる。
    if (action === 'verify') {
      if (typeof b.number !== 'string' || b.number.length > 40) throw new Bad();
      const found = await d.locked('verify', async (s) => {
        const v = await verifyCredential({ store: s.store, now: d.now }, b.number as string);
        return v.status === 'not_found' ? v : { ...v, name: (await s.store.qualification(v.track))?.name };
      });
      return { status: 200, body: found };
    }
    if (!who) return { status: 401, body: { error: 'ログインしてください。' } };
    const staff = Object.prototype.hasOwnProperty.call(STAFF, action) ? STAFF[action] : null;
    if (staff && !(who.admin && who.mfa)) return { status: 403, body: { error: 'この操作はできません。' } };
    const run = staff ?? (Object.prototype.hasOwnProperty.call(MEMBER, action) ? MEMBER[action] : null);
    if (!run) throw new Bad();
    return { status: 200, body: await d.locked(who.id, (s) => run(envOf(d, s), b, who, s)) };
  } catch (e) {
    if (e instanceof Bad) return { status: 400, body: { error: '送られた内容が正しくありません。' } };
    if (e instanceof CertificationError || e instanceof OrderError) return { status: LATER.has(e.code) ? 409 : 400, body: { error: e.message, code: e.code } };
    throw e;
  }
}

/** 署名を確かめたあとの、決済会社からの知らせ。 */
export async function handleWebhook(d: Deps, event: PaymentEvent): Promise<Reply> {
  // だれの注文かを先に調べ、その人の操作と順番に行う。
  const owner = await d.locked(`order-${event.orderId}`, async (s) => (await s.orders.order(event.orderId))?.candidateId ?? null);
  if (!owner) return { status: 200, body: { outcome: 'unknown_order' } };
  return { status: 200, body: { outcome: await d.locked(owner, (s) => handlePaymentEvent(envOf(d, s), event)) } };
}
