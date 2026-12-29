import { contentHash } from '../../supabase/functions/_shared/certificationReviews';
import type { Scope } from '../../supabase/functions/_shared/certificationApi';
import type { BankQuestion, Holder, StaffLog } from '../../supabase/functions/_shared/certificationSql';
import type { ReconcileStore, Run } from '../../supabase/functions/_shared/reconcile';
import { DEMO_ACCOUNT, type DemoOrders } from './demoOrders';
import type { DemoStore } from './demoServer';

/* 見本：氏名・再発行・会員の確認・問題の承認。記録は、画面を閉じると消える。 */
export type DemoDesk = Scope['desk'] & { reconcile: ReconcileStore; questions: BankQuestion[]; asked: Map<string, { memberNo: string; askedAt: number }> };

const content = (q: BankQuestion) => ({ ...q, reasons: (q.details.reasons as string[] | undefined) ?? [], evidence: (q as { evidence?: string[] }).evidence ?? [] });

export function demoDesk(certs: DemoStore, orders: DemoOrders): DemoDesk {
  const names = new Map<string, string>();
  const holders = new Map<string, Holder>();
  const waits = new Map<string, number>();
  const asked = new Map<string, { memberNo: string; askedAt: number }>();
  const questions: BankQuestion[] = [];
  const logs: StaffLog[] = [];
  const tries = async (orderId: string) => {
    const o = orders.all.get(orderId);
    const right = [...certs.rights.values()].find((r) => r.orderId === orderId);
    if (!o || !right) return [];
    return Promise.all((await certs.attempts(o.candidateId, o.track)).filter((a) => a.entitlementId === right.id).map(async (a) => ({
      id: a.id, startedAt: a.startedAt, submittedAt: a.submittedAt, voided: a.voided !== null, passed: a.result?.passed ?? false, heldAt: a.heldAt ?? null, canceledAt: a.canceledAt ?? null, credential: (await certs.credentialByAttempt(a.id))?.number ?? null,
    })));
  };
  let last: Run | null = null;
  return {
    questions, asked,
    reconcile: {
      accounts: async () => [DEMO_ACCOUNT], watch: async () => [],
      orders: async () => [...orders.all.values()].map((o) => ({ ...o, accountId: o.account.id, duplicateRef: o.duplicateRef ?? null, refundAskedAt: o.refundAskedAt ?? null, hasRight: true })),
      save: async (r) => { last = r; },
    },
    findings: async () => ({ runs: [{ account: DEMO_ACCOUNT.id, label: DEMO_ACCOUNT.label, stopped: false, ended: false, at: last?.at ?? null, ok: last?.ok ?? null, payments: last?.payments ?? 0, others: 0, auto: false, okAt: last?.at ?? null }], findings: [] }),
    settleFinding: async () => null,
    name: async (c) => names.get(c) ?? null,
    setName: async (c, n) => { names.set(c, n); },
    holder: async (n) => holders.get(n) ?? null,
    saveHolder: async (h) => { holders.set(h.number, h); },
    credentials: async (c) => [...certs.credentials.values()].filter((x) => x.candidateId === c),
    cooldown: async (keys, t) => { const v = keys.flatMap((k) => waits.get(`${k} ${t}`) ?? []); return v.length ? Math.max(...v) : null; },
    setCooldown: async (k, t, until) => { waits.set(`${k} ${t}`, until); },
    clearCooldowns: async (now) => { for (const [k, v] of waits) if (v <= now) waits.delete(k); },
    askMember: async (c, memberNo, askedAt) => { asked.set(c, { memberNo, askedAt }); },
    memberRequests: async () => [...asked].map(([candidate, x]) => ({ candidate, ...x })),
    closeMemberRequest: async (c) => { asked.delete(c); },
    grantMember: async (g) => {
      if ([...orders.members].some(([c, m]) => c !== g.candidateId && m.key === g.key)) return false;
      orders.members.set(g.candidateId, { state: 'active', paidMonths: g.paidMonths, paidThrough: g.paidThrough, key: g.key });
      return true;
    },
    extendRight: async (id, until) => { const r = certs.rights.get(id); if (r) r.expiresAt = Math.max(r.expiresAt, until); },
    log: async (l) => { logs.push(l); },
    logs: async (orderId) => { const mine = await tries(orderId); return logs.filter((l) => l.order === orderId || mine.some((a) => a.id === l.attempt)).map(({ at, by, action, reason, before, after }) => ({ at, by, action, reason, before, after })); },
    snapshot: async (t) => {
      const [o, a] = [t.order ? orders.all.get(t.order) : undefined, t.attempt ? await certs.attempt(t.attempt) : null];
      const r = o ? [...certs.rights.values()].find((x) => x.orderId === o.id) : a ? certs.rights.get(a.entitlementId) : undefined;
      return structuredClone({ ...(r ? { right: { until: r.expiresAt, stoppedAt: r.revokedAt } } : {}), ...(o ? { order: { status: o.status, attention: o.attention, refundAskedAt: o.refundAskedAt ?? null, refundedAmount: o.refundedAmount } } : {}), ...(a ? { attempt: { passed: a.result?.passed ?? false, voided: a.voided !== null, heldAt: a.heldAt ?? null, canceledAt: a.canceledAt ?? null } } : {}) });
    },
    setStanding: async (t, heldAt, canceledAt) => {
      const a = t.attempt ? await certs.attempt(t.attempt) : null;
      if (a) await certs.saveAttempt({ ...a, revision: a.revision + 1, heldAt, canceledAt }, a.revision);
      const c = [...certs.credentials.values()].find((x) => x.number === t.credential || x.attemptId === t.attempt);
      if (c) certs.credentials.set(c.number, { ...c, heldAt, revokedAt: canceledAt });
    },
    refunding: async () => [...orders.all.values()].filter((o) => o.status === 'paid' && o.refundAskedAt && !o.attention).map((o) => ({ id: o.id, product: o.productId, amount: o.amount, refundAskedAt: o.refundAskedAt })),
    attention: async () => [...orders.all.values()].filter((o) => o.attention).map((o) => ({ id: o.id, product: o.productId, amount: o.amount, status: o.status, attention: o.attention, duplicateAmount: o.duplicateAmount ?? null, refundAskedAt: o.refundAskedAt ?? null, createdAt: o.createdAt })),
    strayEvents: async () => [],
    findOrder: async (text) => [...orders.all.values()].filter((o) => text === '' || o.id === text || o.providerRef === text).reverse().map((o) => ({
      id: o.id, customer: o.customerId, product: o.productId, status: o.status, amount: o.amount, audience: o.audience, refundedAmount: o.refundedAmount, seller: o.parties.seller, payee: o.parties.payee, certifier: o.parties.certifier,
      account: { label: o.account.label, ref: o.account.ref, holder: o.account.holder, stopped: o.account.stopped, ended: o.account.ended }, paymentRef: o.providerRef, attention: o.attention, createdAt: o.createdAt, paidAt: o.paidAt, refundAskedAt: o.refundAskedAt ?? null, refundedAt: o.refundedAt ?? null, events: [],
    })),
    attempts: tries,
    bank: async (t) => Promise.all(structuredClone(questions.filter((q) => q.track === t)).map(async (q) => ({ ...q, hash: await contentHash(content(q)) }))),
    addQuestion: async (n) => {
      const at = questions.findIndex((q) => q.id === n.id);
      const old = questions[at];
      const next: BankQuestion = { ...n, version: (old?.version ?? 0) + 1, approved: false, retired: false, hash: '', reviews: old?.reviews ?? [] };
      if (at < 0) questions.push(next); else questions[at] = next;
      return next.version;
    },
    reviewQuestion: async ({ id, version, decision, comment, hash, approver, decidedAt }) => {
      const q = questions.find((x) => x.id === id);
      if (!q || q.version !== version || (await contentHash(content(q))) !== hash) return false;
      q.reviews.push({ version, decision, comment, at: decidedAt, by: approver, hash });
      if (decision === 'approve') { q.approved = true; q.retired = false; } else if (q.approved) q.retired = true;
      return true;
    },
  };
}

/** 見本用の照合の値。本番では、サーバーだけが持つ鍵を使う。 */
export async function demoHash(kind: string, text: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`demo ${kind} ${text}`));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
