import type { Account, Order } from './orders.ts';

/*
  2026-12-29: 決済会社の記録と、YOGA AI の注文を、毎日見比べる。
  - 見つけるだけ。注文も、受験権も、お金も、ここでは動かさない。どうするかは、運営の人が一覧を見て決める。
  - 決済会社の側の記録（ledger）は、知らせ（Webhook）とは別に、こちらから取りに行く。知らせが届かなかったものも見つかる。
  - 氏名・メール・カードの情報は受け取っても捨てる。残すのは、決済の番号・金額・日時だけ。
*/

/** 決済会社の側の、1件の入金。refunded は、これまでに返した額の合計。 */
export interface Payment { ref: string; orderId: string | null; amount: number; refunded: number; currency: string; at: number }
export interface Dispute { ref: string; status: string }
export interface Ledger { payments: Payment[]; disputes: Dispute[] }
export interface LedgerQuery { from: number; to: number; /** 期間の外でも、必ず見る決済の番号。 */ refs: string[] }

export type Kind = 'payment_not_recorded' | 'unknown_payment' | 'wrong_account' | 'amount_differs' | 'second_payment' | 'refund_not_recorded' | 'refund_missing' | 'refund_stuck' | 'payment_missing' | 'no_right' | 'disputed';
export interface Finding { kind: Kind; ref: string; orderId: string | null; detail: { theirs?: number | null; ours?: number | null; status?: string } }
export interface Checked extends Pick<Order, 'id' | 'status' | 'amount' | 'currency' | 'providerRef' | 'refundedAmount' | 'paidAt' | 'attention'> { accountId: string; duplicateRef: string | null; refundAskedAt: number | null; /** 受験権が一度でも付いたか。受験権の要らない商品では true。 */ hasRight: boolean }
export interface Run { accountId: string; at: number; from: number; to: number; ok: boolean; payments: number; orders: number; others: number; found: number; by: string | null }
export interface ReconcileStore {
  accounts(): Promise<Account[]>;
  /** 期間より前の注文のうち、返金待ち・未解決の指摘があるものの、決済の番号。 */
  watch(accountId: string, from: number): Promise<string[]>;
  /** 期間に支払われた注文と、番号で指した注文。別の口座の注文も、番号が合えば返す。 */
  orders(accountId: string, from: number, ids: string[], refs: string[]): Promise<Checked[]>;
  save(run: Run, findings: Finding[]): Promise<void>;
}

const DAY = 86_400_000;
/** 毎日、この日数だけさかのぼって見直す。1日動かなくても、次の日に追いつく。 */
export const LOOK_BACK = 35;

/** 見比べる。refs は、決済会社に番号で問い合わせたもの。 */
export function compare(accountId: string, ledger: Ledger, orders: Checked[], now: number): { found: Finding[]; /** この検定の印が無い入金の数。同じ口座で、ほかの商品を売っているとき。 */ others: number } {
  const found: Finding[] = [];
  let others = 0;
  const add = (kind: Kind, ref: string, orderId: string | null, detail: Finding['detail'] = {}) => { found.push({ kind, ref, orderId, detail }); };
  const mine = orders.filter((o) => o.accountId === accountId);
  const [byId, byRef] = [new Map(orders.map((o) => [o.id, o])), new Map(mine.flatMap((o) => (o.providerRef ? [[o.providerRef, o] as const] : [])))];
  const seen = new Set<string>();
  for (const p of ledger.payments) {
    seen.add(p.ref);
    const o = byRef.get(p.ref) ?? (p.orderId ? byId.get(p.orderId) : undefined);
    const left = p.amount - p.refunded;
    if (!o && !p.orderId) { others += 1; continue; }
    if (!o) { if (left > 0) add('unknown_payment', p.ref, null, { theirs: p.amount }); continue; }
    if (o.accountId !== accountId) { if (left > 0) add('wrong_account', p.ref, o.id, { theirs: p.amount }); continue; }
    if (o.providerRef === null) { if (left > 0) add('payment_not_recorded', p.ref, o.id, { theirs: p.amount }); continue; }
    if (o.providerRef !== p.ref) { if (left > 0 && !(o.duplicateRef === p.ref && o.attention === 'duplicate_payment')) add('second_payment', p.ref, o.id, { theirs: p.amount }); continue; }
    if (p.amount !== o.amount || p.currency !== o.currency) add('amount_differs', p.ref, o.id, { theirs: p.amount, ours: o.amount });
    if (p.refunded > o.refundedAmount) add('refund_not_recorded', p.ref, o.id, { theirs: p.refunded, ours: o.refundedAmount });
    if (p.refunded < o.refundedAmount) add('refund_missing', p.ref, o.id, { theirs: p.refunded, ours: o.refundedAmount });
    // 知らせは数分で届く。1日たっても返金の記録が無ければ、止まっている。
    if (o.status === 'paid' && o.refundAskedAt !== null && o.attention === null && p.refunded === 0 && now - o.refundAskedAt > DAY) add('refund_stuck', p.ref, o.id, { theirs: 0, ours: o.amount });
  }
  for (const d of ledger.disputes) {
    const o = byRef.get(d.ref) ?? mine.find((x) => x.duplicateRef === d.ref);
    if (o) add('disputed', d.ref, o.id, { status: d.status });
  }
  for (const o of mine) {
    if (o.providerRef !== null && !seen.has(o.providerRef)) add('payment_missing', o.providerRef, o.id, { theirs: null, ours: o.amount });
    if (o.status === 'paid' && o.attention === null && !o.hasRight) add('no_right', o.id, o.id);
  }
  return { found, others };
}

export interface ReconcileDeps { now: () => number; ledger: (a: Account, q: LedgerQuery) => Promise<Ledger>; locked: <T>(who: string, work: (s: { reconcile: ReconcileStore }) => Promise<T>) => Promise<T> }
/**
 * 解約していない口座を、1つずつ照合する。決済会社への問い合わせの間は、DBを止めない。
 * 1つの口座で失敗しても、ほかの口座は続ける。失敗した回は「失敗」と残し、前の指摘はそのままにする。
 */
export async function reconcileAll(d: ReconcileDeps, by: string | null): Promise<{ account: string; ok: boolean; found: number }[]> {
  const out: { account: string; ok: boolean; found: number }[] = [];
  const accounts = await d.locked('reconcile', (s) => s.reconcile.accounts());
  for (const a of accounts.filter((x) => !x.ended)) {
    const now = d.now();
    // いま支払っている途中のものを、間違いと数えないよう、1時間前までを見る。
    const [from, to] = [now - LOOK_BACK * DAY, now - 3_600_000];
    const run = { accountId: a.id, at: now, from, to, by };
    try {
      const refs = await d.locked('reconcile', (s) => s.reconcile.watch(a.id, from));
      // 知らせの時刻は入金より少し遅い。境目の分を落とさないよう、決済会社の側は1日広く取る。
      const ledger = await d.ledger(a, { from: from - DAY, to, refs });
      // 注文は、決済会社の記録を取ったあとで読む。逆にすると、その間の入金が「記録なし」に見える。
      const found = await d.locked('reconcile', async (s) => {
        const orders = await s.reconcile.orders(a.id, from, ledger.payments.flatMap((p) => p.orderId ?? []), [...new Set([...refs, ...ledger.payments.map((p) => p.ref), ...ledger.disputes.map((x) => x.ref)])]);
        // まだ取りに行っていない、1時間以内の入金は比べない。
        const known = new Set([...refs, ...ledger.payments.map((p) => p.ref)]);
        const { found: list, others } = compare(a.id, ledger, orders.filter((o) => known.has(o.providerRef ?? '') || o.paidAt === null || o.paidAt <= to), now);
        await s.reconcile.save({ ...run, ok: true, payments: ledger.payments.length, orders: orders.length, others, found: list.length }, list);
        return list.length;
      });
      out.push({ account: a.label, ok: true, found });
    } catch (e) {
      // 中身は残さない（決済会社の応答に、個人の情報が入ることがある）。
      console.error('reconcile failed', e instanceof Error ? e.name : 'unknown');
      await d.locked('reconcile', (s) => s.reconcile.save({ ...run, ok: false, payments: 0, orders: 0, others: 0, found: 0 }, []));
      out.push({ account: a.label, ok: false, found: 0 });
    }
  }
  return out;
}
