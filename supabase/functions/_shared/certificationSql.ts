import { contentHash, contentOf, type Content, type Decision } from './certificationReviews.ts';
import type { Attempt, Credential, Entitlement, Policy, Qualification, Question, Review, Store } from './certification.ts';
import type { FreeProduct, FreeStore, Guest } from './certificationFree.ts';
import type { Checked, Finding, Ledger, ReconcileStore } from './reconcile.ts';
import type { LegalDoc } from './saleLegal.ts';
import type { Account, Membership, Order, OrderStore, Parties, Price, Product, Settings, Terms } from './orders.ts';

/*
  2026-12-26: 検定の記録をDBに読み書きする部分（試作）。表は docs/drafts/certification*.sql。
  - 値は必ず $1, $2 で渡す。文字をつないでSQLを作らない。
  - JSON は文字のまま渡し、DBの側で直す（$1::text::jsonb）。$1::jsonb だと、つなぐ部品が二重に変換してしまう。
  - 時刻は、外ではミリ秒、DBでは timestamptz。
  - 決済の知らせの処理など、いくつもの書き込みは、呼び出す側が1つのトランザクションにまとめる。
*/

export type Row = Record<string, unknown>;
export type Query = (text: string, params?: unknown[]) => Promise<Row[]>;

const ms = (c: string, as = c) => `(extract(epoch from ${c}) * 1000)::float8 as "${as}"`;
const at = (n: number) => `to_timestamp($${n}::float8 / 1000)`;
const one = <T,>(rows: Row[]): T | null => (rows[0] as T | undefined) ?? null;
const whole = (v: number | null) => (v === null ? null : Math.round(v));

/** だれのものとして読み書きするか。登録した人は candidate_id、未登録の人は guest_id。 */
type Owner = 'candidate_id' | 'guest_id';
const attemptOf = (o: Owner) => `id, ${o} as "candidateId", track, policy_version as "policyVersion", entitlement_id as "entitlementId", revision,
  ${ms('started_at', 'startedAt')}, ${ms('ends_at', 'endsAt')}, ${ms('submitted_at', 'submittedAt')}, items, result, voided, history, supplement, ${ms('held_at', 'heldAt')}, ${ms('canceled_at', 'canceledAt')}`;
const toAttempt = (r: Row): Attempt => ({ ...(r as unknown as Attempt), startedAt: Math.round(r.startedAt as number), endsAt: Math.round(r.endsAt as number), submittedAt: whole(r.submittedAt as number | null) });
const QUESTION = 'id, version, track, field, body as text, choices, answer, critical, group_name as "group", approved_at is not null as approved';
const rightOf = (o: Owner) => `id, ${o} as "candidateId", track, max_attempts as "maxAttempts", ${ms('expires_at', 'expiresAt')}, ${ms('revoked_at', 'revokedAt')}, order_id as "orderId"`;
const RIGHT = rightOf('candidate_id');
const CREDENTIAL = `number, attempt_id as "attemptId", candidate_id as "candidateId", track, ${ms('issued_at', 'issuedAt')}, ${ms('expires_at', 'expiresAt')}, ${ms('revoked_at', 'revokedAt')}, ${ms('held_at', 'heldAt')}`;

export function certificationStore(q: Query, owner: Owner = 'candidate_id'): Store {
  const [ATTEMPT, RIGHT] = [attemptOf(owner), rightOf(owner)];
  const freed = async () => new Set((await q('select id, version from cert_questions where freed_at is not null')).map((r) => `${r.id}@${r.version}`));
  return {
    qualification: async (track) => one<Qualification>(await q('select track, name, prefix, certifier, examiner, requires, study from cert_qualifications where track = $1', [track])),
    policy: async (track, version) => {
      const r = one<Row>(await q(`select track, version, status, minutes, blueprint, pass_rate::float8 as "passRate", safety_field, safety_min, critical_count as "criticalCount", critical_always as "criticalAlways", apart,
        needs_review as "needsReview", valid_months as "validMonths", retake_after_hours as "retakeAfterHours"
        from cert_policies where track = $1 and (version = $2 or ($2::text is null and status = 'approved'))`, [track, version ?? null]));
      if (!r) return null;
      const { safety_field, safety_min, status, ...rest } = r;
      return { ...rest, status: status === 'approved' ? 'approved' : 'draft', safety: { field: safety_field, min: safety_min } } as unknown as Policy;
    },
    // 誤りの見つかった問題は、新しい試験には出さない。
    questions: async (track) => (await q(`select ${QUESTION} from cert_questions c where track = $1 and approved_at is not null and freed_at is null and retired_at is null and materials_ready
      and version = (select max(version) from cert_questions n where n.id = c.id and n.approved_at is not null)`, [track])) as unknown as Question[],
    question: async (id, version) => one<Question>(await q(`select ${QUESTION} from cert_questions where id = $1 and version = $2`, [id, version])),
    entitlements: async (c, t) => (await q(`select ${RIGHT} from cert_entitlements where ${owner} = $1 and track = $2`, [c, t])) as unknown as Entitlement[],
    attempts: async (c, t) => (await q(`select ${ATTEMPT} from cert_attempts where ${owner} = $1 and track = $2 order by started_at`, [c, t])).map(toAttempt),
    attempt: async (id) => { const r = one<Row>(await q(`select ${ATTEMPT} from cert_attempts where id = $1`, [id])); return r && toAttempt(r); },
    attemptsWithQuestion: async (id, version) => (await q(`select ${ATTEMPT} from cert_attempts where items @> $1::text::jsonb`, [JSON.stringify([{ questionId: id, version }])])).map(toAttempt),
    freeQuestion: async (id, version) => { await q('update cert_questions set freed_at = coalesce(freed_at, now()) where id = $1 and version = $2', [id, version]); return freed(); },
    freedQuestions: freed,
    saveAttempt: async (a, expected) => {
      const json = [JSON.stringify(a.items), a.result && JSON.stringify(a.result), a.voided && JSON.stringify(a.voided), JSON.stringify(a.history), JSON.stringify(a.supplement ?? [])];
      const rows = expected === null
        ? await q(`insert into cert_attempts (id, ${owner}, track, policy_version, entitlement_id, revision, started_at, ends_at, submitted_at, items, result, voided, history, supplement)
            values ($1, $2, $3, $4, $5, $6, ${at(7)}, ${at(8)}, ${at(9)}, $10::text::jsonb, $11::text::jsonb, $12::text::jsonb, $13::text::jsonb, $14::text::jsonb) on conflict do nothing returning id`,
        [a.id, a.candidateId, a.track, a.policyVersion, a.entitlementId, a.revision, a.startedAt, a.endsAt, a.submittedAt, ...json])
        : await q(`update cert_attempts set revision = $2, submitted_at = ${at(3)}, items = $4::text::jsonb, result = $5::text::jsonb, voided = $6::text::jsonb, history = $7::text::jsonb, supplement = $8::text::jsonb where id = $1 and revision = $9 returning id`,
          [a.id, a.revision, a.submittedAt, ...json, expected]);
      return rows.length === 1;
    },
    review: async (id) => one<Review>(await q(`select attempt_id as "attemptId", decision, reviewer_id as "reviewerId", ${ms('reviewed_at', 'at')} from cert_reviews where attempt_id = $1`, [id])),
    credentialByAttempt: async (id) => one<Credential>(await q(`select ${CREDENTIAL} from cert_credentials where attempt_id = $1`, [id])),
    credentialByNumber: async (n) => one<Credential>(await q(`select ${CREDENTIAL} from cert_credentials where number = $1`, [n])),
    saveCredential: async (c) => { await q(`insert into cert_credentials (number, attempt_id, candidate_id, track, issued_at, expires_at) values ($1, $2, $3, $4, ${at(5)}, ${at(6)})`, [c.number, c.attemptId, c.candidateId, c.track, c.issuedAt, c.expiresAt]); },
  };
}

/** 無料の検定と、未登録の受験。 */
export function freeStore(q: Query): FreeStore {
  return {
    product: async (track) => one<FreeProduct>(await q('select id, attempts, window_days as "windowDays" from cert_products where track = $1 and free order by id limit 1', [track])),
    award: async (track) => one<{ award: 'certificate' | 'badge' }>(await q('select award from cert_qualifications where track = $1', [track]))?.award ?? 'certificate',
    grant: async (o, id, track, attempts, until) => {
      const [column, value]: [Owner, string] = 'user' in o ? ['candidate_id', o.user] : ['guest_id', o.guest];
      await q(`insert into cert_entitlements (id, ${column}, track, max_attempts, expires_at) values ($1, $2, $3, $4, ${at(5)})`, [id, value, track, attempts, until]);
    },
    addGuest: async (g) => { await q(`insert into cert_guests (id, token_hash, track, visitor, created_at, expires_at) values ($1, $2, $3, $4, ${at(5)}, ${at(6)})`, [g.id, g.tokenHash, g.track, g.visitor, g.createdAt, g.expiresAt]); },
    guest: async (hash) => one<Guest>(await q(`select id, token_hash as "tokenHash", track, visitor, ${ms('created_at', 'createdAt')}, ${ms('expires_at', 'expiresAt')}, claimed_by as "claimedBy" from cert_guests where token_hash = $1 for update`, [hash])),
    guestsSince: async (visitor, since) => Number((await q(`select count(*)::int as n from cert_guests where visitor = $1 and created_at > ${at(2)}`, [visitor, since]))[0].n),
    hand: async (guest, user, t) => {
      for (const table of ['cert_entitlements', 'cert_attempts']) await q(`update ${table} set candidate_id = $2, guest_id = null where guest_id = $1`, [guest, user]);
      await q(`update cert_guests set claimed_by = $2, claimed_at = ${at(3)} where id = $1`, [guest, user, t]);
    },
    // 引き継がれなかった受験は、期限が過ぎたら答えごと消える。
    purge: async (now) => { await q(`delete from cert_guests where expires_at <= ${at(1)}`, [now]); },
  };
}

/** 主体の行。x は cert_parties。 */
const PARTIES = `json_build_object('operator', x.operator, 'seller', x.seller, 'paymentContractor', x.payment_contractor, 'payee', x.payee, 'certifier', x.certifier, 'examiner', x.examiner, 'contentOwner', x.content_owner, 'dataController', x.data_controller,
  'contact', json_build_object('rep', x.seller_rep, 'postal', x.seller_postal, 'address', x.seller_address, 'phone', x.seller_phone, 'hours', x.seller_hours, 'email', x.seller_email))`;
/** 口座の行。k は payment_accounts。秘密鍵は、この表にも注文にも無い。 */
const ACCOUNT = `json_build_object('id', k.id, 'provider', k.provider, 'mode', k.mode, 'ref', k.ref, 'slot', k.key_slot, 'holder', k.holder, 'label', k.label, 'stopped', k.stopped_at is not null, 'ended', k.ended_at is not null)`;
const ORDER = `o.id, o.customer_id as "customerId", o.candidate_id as "candidateId", o.product_id as "productId", p.track, o.price_id as "priceId", o.audience, o.amount, o.status, ${ms('o.created_at', 'createdAt')}, ${ms('o.paid_at', 'paidAt')},
  o.provider_ref as "providerRef", o.fee, o.refunded_amount as "refundedAmount", o.attention, o.duplicate_ref as "duplicateRef", o.duplicate_amount as "duplicateAmount", ${ms('o.refund_asked_at', 'refundAskedAt')}, o.terms_version as "termsVersion", o.member_rule as "memberRule", o.contract,
  o.currency, ${ms('o.closed_at', 'closedAt')}, ${ms('o.canceled_at', 'canceledAt')}, ${ms('o.refunded_at', 'refundedAt')}, o.refund_tries as "refundTries", ${ms('o.refund_failed_at', 'refundFailedAt')}, o.refund_failed_ref as "refundFailedRef", o.parties_id as "partiesId", ${ACCOUNT} as account, ${PARTIES} as parties
  from cert_orders o join cert_products p on p.id = o.product_id join cert_parties x on x.id = o.parties_id join payment_accounts k on k.id = o.account_id`;

export function orderStore(q: Query): OrderStore {
  return {
    product: async (id) => one<Product>(await q('select id, kind, track, name, attempts, window_days as "windowDays", expiry_rule as "expiryRule", sale_approved_at is not null as approved from cert_products where id = $1', [id])),
    prices: async (id) => (await q(`select id, product_id as "productId", audience, kind, amount, ${ms('starts_at', 'startsAt')}, ${ms('ends_at', 'endsAt')}, status from cert_prices where product_id = $1`, [id])) as unknown as Price[],
    parties: async (id) => (await q(`select ${PARTIES} as p from cert_parties x join cert_products c on c.parties_id = x.id where c.id = $1`, [id]))[0].p as unknown as Parties,
    terms: async (id) => (await q(`select x.id as "partiesId", case when k.id is not null then ${ACCOUNT} end as account from cert_products c join cert_parties x on x.id = c.parties_id left join payment_accounts k on k.id = x.account_id where c.id = $1 for share of c`, [id]))[0] as unknown as Terms,
    customer: async (c) => {
      await q('insert into customers (user_id) values ($1) on conflict (user_id) do nothing', [c]);
      return (await q('select id from customers where user_id = $1', [c]))[0].id as string;
    },
    linkCustomer: async (customer, account, ref) => { await q('insert into payment_customers (account_id, ref, customer_id) values ($1, $2, $3) on conflict do nothing', [account, ref, customer]); },
    saveLegal: async (hash, version, docs) => { await q('insert into cert_legal_texts (hash, version, body) values ($1, $2, $3::text::jsonb) on conflict (hash) do nothing', [hash, version, JSON.stringify(docs)]); },
    legal: async (hash) => one<{ body: LegalDoc[] }>(await q('select body from cert_legal_texts where hash = $1', [hash]))?.body ?? null,
    settings: async (track) => {
      const rule = one<{ months: number; once: boolean; fee: number | null }>(await q('select min_paid_months as months, once_per_person as once, monthly_fee as fee from cert_member_rules where track = $1 and starts_at <= now() order by starts_at desc limit 1', [track]));
      const minutes = one<{ m: number }>(await q('select pending_minutes as m from cert_settings'))?.m ?? 60;
      // 条件がまだ決まっていない資格では、割引を出さない。
      return { memberMinPaidMonths: rule?.months ?? Number.MAX_SAFE_INTEGER, memberOnce: rule?.once ?? true, pendingMinutes: minutes, memberFee: rule?.fee ?? null } as Settings;
    },
    membership: async (c) => {
      const r = one<{ paidMonths: number; paidThrough: number; key: string | null }>(await q(`select paid_months as "paidMonths", ${ms('paid_through', 'paidThrough')}, member_key as key from cert_member_checks where candidate_id = $1`, [c]));
      return (r ? { state: 'active', ...r } : { state: 'none', paidMonths: 0, paidThrough: null }) as Membership;
    },
    orders: async (c) => (await q(`select ${ORDER} where o.candidate_id = $1 order by o.created_at`, [c])) as unknown as Order[],
    order: async (id) => one<Order>(await q(`select ${ORDER} where o.id = $1`, [id])),
    saveOrder: async (o) => {
      const state = [o.id, o.status, o.paidAt, o.providerRef, o.fee, o.refundedAmount, o.attention, o.duplicateRef ?? null, o.duplicateAmount ?? null, o.refundAskedAt ?? null, o.closedAt ?? null, o.canceledAt ?? null, o.refundedAt ?? null];
      const failed = [o.refundTries ?? 0, o.refundFailedAt ?? null, o.refundFailedRef ?? null];
      // 状態だけを直す。顧客・販売者・口座・価格は、申し込んだときのまま。
      const found = await q(`update cert_orders set status = $2, paid_at = ${at(3)}, provider_ref = $4, fee = $5, refunded_amount = $6, attention = $7, duplicate_ref = $8, duplicate_amount = $9,
        refund_asked_at = ${at(10)}, closed_at = ${at(11)}, canceled_at = ${at(12)}, refunded_at = ${at(13)}, refund_tries = $14, refund_failed_at = ${at(15)}, refund_failed_ref = $16 where id = $1 returning id`, [...state, ...failed]);
      if (found.length) return;
      await q(`insert into cert_orders (id, status, paid_at, provider_ref, fee, refunded_amount, attention, duplicate_ref, duplicate_amount, refund_asked_at, closed_at, canceled_at, refunded_at,
          candidate_id, product_id, price_id, parties_id, audience, amount, created_at, terms_version, member_rule, contract, legal_hash, customer_id, account_id, provider, currency)
        values ($1, $2, ${at(3)}, $4, $5, $6, $7, $8, $9, ${at(10)}, ${at(11)}, ${at(12)}, ${at(13)}, $14, $15, $16, $17, $18, $19, ${at(20)}, $21, $22, $23::text::jsonb, $23::text::jsonb->>'legal', $24, $25, $26, $27)`,
      [...state, o.candidateId, o.productId, o.priceId, o.partiesId, o.audience, o.amount, o.createdAt, o.termsVersion ?? null, o.memberRule ?? null, o.contract ? JSON.stringify(o.contract) : null, o.customerId, o.account.id, o.account.provider, o.currency]);
    },
    eventDone: async (e) => (await q('select 1 from cert_payment_events where account_id = $1 and id = $2', [e.accountId, e.id])).length > 0,
    markEvent: async (e, outcome, orderId) => { await q(`insert into cert_payment_events (account_id, id, type, order_id, ref, amount, occurred_at, outcome) values ($1, $2, $3, $4, $5, $6, ${at(7)}, $8) on conflict do nothing`, [e.accountId, e.id, e.type, orderId, e.ref, e.amount, e.at, outcome]); },
    addEntitlement: async (e) => (await q(`insert into cert_entitlements (id, candidate_id, track, max_attempts, expires_at, order_id) values ($1, $2, $3, $4, ${at(5)}, $6) on conflict do nothing returning id`, [e.id, e.candidateId, e.track, e.maxAttempts, e.expiresAt, e.orderId])).length === 1,
    entitlementByOrder: async (id) => one<Entitlement>(await q(`select ${RIGHT} from cert_entitlements where order_id = $1`, [id])),
    revokeEntitlement: async (id, t) => { await q(`update cert_entitlements set revoked_at = ${at(2)} where id = $1`, [id, t]); },
    restoreEntitlement: async (id, until) => { await q(`update cert_entitlements set revoked_at = null, expires_at = greatest(expires_at, ${at(2)}) where id = $1`, [id, until]); },
    discountUsed: async (track, key) => (await q('select 1 from cert_discount_uses where track = $1 and member_key = $2', [track, key])).length > 0,
    useDiscount: async (track, key, orderId) => (await q('insert into cert_discount_uses (track, member_key, order_id) values ($1, $2, $3) on conflict (track, member_key) do update set order_id = excluded.order_id where cert_discount_uses.order_id = excluded.order_id returning order_id', [track, key, orderId])).length === 1,
    releaseDiscount: async (orderId) => { await q('delete from cert_discount_uses where order_id = $1', [orderId]); },
  };
}

/** 照合。決済会社の記録と比べるための読み出しと、見つけたことの記録。 */
export function reconcileStore(q: Query): ReconcileStore {
  return {
    accounts: async () => (await q(`select ${ACCOUNT} as a from payment_accounts k order by k.opened_at, k.id`)).map((r) => r.a as Account),
    watch: async (account, from) => (await q(`select o.provider_ref as ref from cert_orders o where o.account_id = $1 and o.provider_ref is not null and o.paid_at < ${at(2)} and o.status = 'paid' and o.refund_asked_at is not null
      union select f.ref from cert_findings f where f.account_id = $1 and f.resolved_at is null and f.kind <> 'no_right'
      union select o.provider_ref from cert_findings f join cert_orders o on o.id = f.order_id where f.account_id = $1 and f.resolved_at is null and o.account_id = $1 and o.provider_ref is not null`, [account, from])).map((r) => r.ref as string),
    orders: async (account, from, ids, refs) => (await q(`select o.id, o.account_id as "accountId", o.status, o.amount, o.currency, o.provider_ref as "providerRef", o.duplicate_ref as "duplicateRef", o.refunded_amount as "refundedAmount", ${ms('o.paid_at', 'paidAt')}, ${ms('o.refund_asked_at', 'refundAskedAt')}, o.attention,
        -- 登録を消した人の受験権は、記録ごと消えている。受験権の要らない商品もある。
        (o.candidate_id is null or p.kind = 'practical_retake' or exists (select 1 from cert_entitlements e where e.order_id = o.id)) as "hasRight"
      from cert_orders o join cert_products p on p.id = o.product_id where (o.account_id = $1 and (o.paid_at >= ${at(2)} or o.provider_ref = any($4::text[]) or o.duplicate_ref = any($4::text[]))) or o.id = any($3::uuid[])`, [account, from, ids, refs])) as unknown as Checked[],
    save: async (r, found: Finding[]) => {
      await q(`insert into cert_reconcile_runs (account_id, ran_at, from_at, to_at, ok, payments, orders, others, found, by_id) values ($1, ${at(2)}, ${at(3)}, ${at(4)}, $5, $6, $7, $8, $9, $10)`, [r.accountId, r.at, r.from, r.to, r.ok, r.payments, r.orders, r.others, r.found, r.by]);
      if (!r.ok) return;
      // 同じ食い違いは1行のまま、見た日だけを新しくする。確認を終えたあとで中身が変わったら、もう一度一覧に出す。
      for (const f of found) await q(`insert into cert_findings (account_id, kind, ref, order_id, detail, first_seen, last_seen) values ($1, $2, $3, $4, $5::text::jsonb, ${at(6)}, ${at(6)})
        on conflict (account_id, kind, ref) do update set last_seen = excluded.last_seen, order_id = excluded.order_id, detail = excluded.detail,
          resolved_at = case when cert_findings.resolved_by is not null and cert_findings.detail = excluded.detail then cert_findings.resolved_at end,
          resolved_by = case when cert_findings.detail = excluded.detail then cert_findings.resolved_by end`, [r.accountId, f.kind, f.ref, f.orderId, JSON.stringify(f.detail), r.at]);
      // 食い違いが消えたものは、終わりにする。不審請求だけは、対応の期限があるので、人が確認を終えるまで残す。
      await q(`update cert_findings set resolved_at = ${at(2)} where account_id = $1 and resolved_at is null and last_seen < ${at(2)} and kind <> 'disputed'`, [r.accountId, r.at]);
    },
  };
}
/** 支払いの「代わり」の口座の記録。本物の決済会社が無いので、届いた知らせを、決済会社の記録とみなす。試験だけで使う。 */
export async function standInLedger(q: Query, account: string): Promise<Ledger> {
  const rows = await q(`select ref, max(order_id::text) as "orderId", coalesce(max(amount) filter (where type = 'paid'), 0) as amount, coalesce(max(amount) filter (where type = 'refunded'), 0) as refunded, min(extract(epoch from occurred_at) * 1000)::float8 as at from cert_payment_events e where account_id = $1 and ref <> '' and not (type = 'refunded' and exists (select 1 from cert_payment_events f where f.account_id = e.account_id and f.ref = e.ref and f.type = 'refund_failed' and f.occurred_at >= e.occurred_at)) group by ref`, [account]);
  return { payments: rows.map((r) => ({ ...r, currency: 'jpy' })) as unknown as Ledger['payments'], disputes: [] };
}

export interface Holder { number: string; name: string | null; recoveryHash: string; failed: number; failedAt: number | null; hidden: boolean }
export interface BankQuestion { id: string; version: number; track: string; field: string; text: string; choices: string[]; answer: number; critical: string | null; group: string | null; approved: boolean; retired: boolean; materialsReady: boolean; details: Row; /** 今の版の中身の印。承認の送信に付けてもらい、見ていた中身と同じかを確かめる。 */ hash: string; reviews: { version: number; decision: Decision; comment: string; at: number; by: string; hash: string }[] }
export type { Decision };
export interface ReviewInput { id: string; version: number; hash: string; decision: Decision; comment: string; by: string; approver: string; decidedAt: number; source: 'screen' | 'file' }
export type NewQuestion = Pick<BankQuestion, 'id' | 'track' | 'field' | 'text' | 'choices' | 'answer' | 'critical' | 'group' | 'materialsReady' | 'details'> & { evidence: string[] };
/** 氏名、再発行、会員の確認、問題の承認。試験と申込の決まりとは分けて置く。 */
export interface Target { order?: string | null; attempt?: string | null; credential?: string | null; customer?: string | null }
export interface StaffLog extends Target { at: number; by: string; action: string; reason: string; before: Row; after: Row }
export interface DeskStore {
  name(candidateId: string): Promise<string | null>;
  setName(candidateId: string, name: string): Promise<void>;
  holder(number: string): Promise<Holder | null>;
  saveHolder(h: Holder): Promise<void>;
  credentials(candidateId: string): Promise<Credential[]>;
  cooldown(keys: string[], track: string): Promise<number | null>;
  setCooldown(key: string, track: string, until: number): Promise<void>;
  clearCooldowns(now: number): Promise<void>;
  askMember(candidateId: string, memberNo: string, at: number): Promise<void>;
  memberRequests(): Promise<{ candidate: string; memberNo: string; askedAt: number }[]>;
  closeMemberRequest(candidateId: string): Promise<void>;
  /** その会員番号が、別の登録で使われていたら false。 */
  grantMember(g: { candidateId: string; paidMonths: number; paidThrough: number; key: string; by: string; at: number }): Promise<boolean>;
  extendRight(entitlementId: string, until: number): Promise<void>;
  /** 運営の操作の記録。足すだけで、直せない。 */
  log(l: StaffLog): Promise<void>;
  logs(orderId: string): Promise<Row[]>;
  /** 操作の前と後に残す、今の状態。氏名・メール・会員番号・答えは入れない。 */
  snapshot(t: Target): Promise<Row>;
  /** 保留・取消しの印を付ける、外す。受験の記録と合格番号の、ある方の両方に付ける。 */
  setStanding(t: Target, heldAt: number | null, canceledAt: number | null): Promise<void>;
  /** 返金を頼んで、決済会社からの知らせを待っている注文。 */
  refunding(): Promise<Row[]>;
  attention(): Promise<Row[]>;
  /** 照合：口座ごとの最後の回と、終わっていない食い違い。 */
  findings(): Promise<{ runs: Row[]; findings: Row[] }>;
  /** 食い違いの確認を終える。無ければ null。 */
  settleFinding(account: string, kind: string, ref: string, by: string, at: number): Promise<{ order: string | null; detail: Row } | null>;
  /** 口座と注文が合わなかった知らせ、注文が見つからなかった知らせ。 */
  strayEvents(): Promise<Row[]>;
  /** 問い合わせと返金のとき、注文番号か決済の番号から、元の注文と口座を特定する。氏名やメールは返さない。 */
  /** 空なら、新しい順に50件。 */
  findOrder(text: string): Promise<Row[]>;
  attempts(orderId: string): Promise<Row[]>;
  bank(track: string): Promise<BankQuestion[]>;
  addQuestion(n: NewQuestion): Promise<number>;
  /** 見ていた版と中身が、今のものと違えば false。何も記録しない。 */
  reviewQuestion(r: ReviewInput): Promise<boolean>;
}

/** 承認の対象になる中身。理由は details に入っている。 */
const content = (x: BankQuestion & { evidence: string[] }): Content => ({ ...x, reasons: Array.isArray(x.details.reasons) ? x.details.reasons.map(String) : [] });

export function deskStore(q: Query): DeskStore {
  return {
    name: async (c) => one<{ name: string }>(await q('select name from cert_candidate_names where candidate_id = $1', [c]))?.name ?? null,
    setName: async (c, name) => { await q('insert into cert_candidate_names (candidate_id, name) values ($1, $2) on conflict (candidate_id) do update set name = excluded.name, updated_at = now()', [c, name]); },
    holder: async (n) => one<Holder>(await q(`select number, name, recovery_hash as "recoveryHash", failed, ${ms('failed_at', 'failedAt')}, hidden_at is not null as hidden from cert_credential_holders where number = $1`, [n])),
    saveHolder: async (h) => {
      await q(`insert into cert_credential_holders (number, name, recovery_hash, failed, failed_at, hidden_at) values ($1, $2, $3, $4, ${at(5)}, case when $6 then now() end)
        on conflict (number) do update set name = excluded.name, recovery_hash = excluded.recovery_hash, failed = excluded.failed, failed_at = excluded.failed_at,
          hidden_at = case when $6 then coalesce(cert_credential_holders.hidden_at, now()) end, updated_at = now()`, [h.number, h.name, h.recoveryHash, h.failed, h.failedAt, h.hidden]);
    },
    credentials: async (c) => (await q(`select ${CREDENTIAL} from cert_credentials where candidate_id = $1 order by issued_at`, [c])) as unknown as Credential[],
    cooldown: async (keys, track) => one<{ u: number | null }>(await q(`select max(extract(epoch from until) * 1000)::float8 as u from cert_cooldowns where person_key = any($1::text[]) and track = $2`, [keys, track]))?.u ?? null,
    setCooldown: async (key, track, until) => { await q(`insert into cert_cooldowns (person_key, track, until) values ($1, $2, ${at(3)}) on conflict (person_key, track) do update set until = greatest(cert_cooldowns.until, excluded.until)`, [key, track, until]); },
    clearCooldowns: async (t) => { await q(`delete from cert_cooldowns where until <= ${at(1)}`, [t]); },
    askMember: async (c, no, t) => { await q(`insert into cert_member_requests (candidate_id, member_no, asked_at) values ($1, $2, ${at(3)}) on conflict (candidate_id) do update set member_no = excluded.member_no, asked_at = excluded.asked_at`, [c, no, t]); },
    memberRequests: async () => (await q(`select candidate_id as candidate, member_no as "memberNo", ${ms('asked_at', 'askedAt')} from cert_member_requests order by asked_at limit 200`)) as never,
    closeMemberRequest: async (c) => { await q('delete from cert_member_requests where candidate_id = $1', [c]); },
    grantMember: async (g) => {
      if ((await q('select 1 from cert_member_checks where member_key = $1 and candidate_id <> $2', [g.key, g.candidateId])).length) return false;
      await q(`insert into cert_member_checks (candidate_id, paid_months, paid_through, member_key, checked_by, checked_at) values ($1, $2, ${at(3)}, $4, $5, ${at(6)})
        on conflict (candidate_id) do update set paid_months = excluded.paid_months, paid_through = excluded.paid_through, member_key = excluded.member_key, checked_by = excluded.checked_by, checked_at = excluded.checked_at`, [g.candidateId, g.paidMonths, g.paidThrough, g.key, g.by, g.at]);
      return true;
    },
    extendRight: async (id, until) => { await q(`update cert_entitlements set expires_at = greatest(expires_at, ${at(2)}) where id = $1`, [id, until]); },
    log: async (l) => { await q(`insert into cert_staff_log (at, by_id, action, order_id, attempt_id, reason, before, after, customer_id, credential) values (${at(1)}, $2, $3, $4, $5, $6, $7::text::jsonb, $8::text::jsonb, $9, $10)`, [l.at, l.by, l.action, l.order ?? null, l.attempt ?? null, l.reason, JSON.stringify(l.before), JSON.stringify(l.after), l.customer ?? null, l.credential ?? null]); },
    logs: (order) => q(`select ${ms('l.at', 'at')}, l.by_id as by, l.action, l.reason, l.before, l.after from cert_staff_log l where l.order_id = $1 or l.attempt_id in (select a.id from cert_attempts a join cert_entitlements e on e.id = a.entitlement_id where e.order_id = $1) order by l.id`, [order]),
    snapshot: async (t) => {
      const at_ = (c: string) => `round(extract(epoch from ${c}) * 1000)::float8`;
      const [r] = await q(`select
        (select json_build_object('status', o.status, 'attention', o.attention, 'refundAskedAt', ${at_('o.refund_asked_at')}, 'refundedAmount', o.refunded_amount) from cert_orders o where o.id = $1) as "order",
        (select json_build_object('until', ${at_('e.expires_at')}, 'stoppedAt', ${at_('e.revoked_at')}) from cert_entitlements e where e.order_id = $1 or e.id = (select entitlement_id from cert_attempts where id = $2)) as "right",
        (select json_build_object('passed', coalesce((a.result->>'passed')::boolean, false), 'voided', a.voided is not null, 'heldAt', ${at_('a.held_at')}, 'canceledAt', ${at_('a.canceled_at')}) from cert_attempts a where a.id = $2) as attempt,
        (select json_build_object('heldAt', ${at_('c.held_at')}, 'revokedAt', ${at_('c.revoked_at')}) from cert_credentials c where c.number = $3 or c.attempt_id = $2) as credential`, [t.order ?? null, t.attempt ?? null, t.credential ?? null]);
      return Object.fromEntries(Object.entries(r).filter(([, v]) => v !== null));
    },
    setStanding: async (t, held, canceled) => {
      await q(`update cert_attempts set held_at = ${at(2)}, canceled_at = ${at(3)} where id = $1`, [t.attempt ?? null, held, canceled]);
      await q(`update cert_credentials set held_at = ${at(3)}, revoked_at = ${at(4)} where number = $1 or attempt_id = $2`, [t.credential ?? null, t.attempt ?? null, held, canceled]);
    },
    refunding: () => q(`select id, product_id as product, amount, ${ms('refund_asked_at', 'refundAskedAt')} from cert_orders where status = 'paid' and refund_asked_at is not null and attention is null order by refund_asked_at limit 200`),
    attention: () => q(`select id, product_id as product, amount, status, attention, duplicate_amount as "duplicateAmount", ${ms('refund_asked_at', 'refundAskedAt')}, ${ms('created_at', 'createdAt')} from cert_orders where attention is not null order by created_at limit 200`),
    findings: async () => ({
      runs: await q(`select k.id as account, k.label, k.stopped_at is not null as stopped, k.ended_at is not null as ended, ${ms('r.ran_at', 'at')}, r.ok, r.payments, r.others, r.by_id is null as auto,
        (select extract(epoch from max(g.ran_at)) * 1000 from cert_reconcile_runs g where g.account_id = k.id and g.ok)::float8 as "okAt"
        from payment_accounts k left join lateral (select * from cert_reconcile_runs x where x.account_id = k.id order by x.id desc limit 1) r on true order by k.opened_at, k.id`),
      findings: await q(`select f.account_id as account, k.label, f.kind, f.ref, f.order_id as "order", f.detail, ${ms('f.first_seen', 'firstSeen')} from cert_findings f join payment_accounts k on k.id = f.account_id where f.resolved_at is null order by f.first_seen limit 200`),
    }),
    settleFinding: async (account, kind, ref, by, t) => one(await q(`update cert_findings set resolved_at = ${at(5)}, resolved_by = $4 where account_id = $1 and kind = $2 and ref = $3 and resolved_at is null returning order_id as "order", detail`, [account, kind, ref, by, t])),
    strayEvents: () => q(`select e.id, k.label as account, e.type, e.ref, e.amount, e.outcome, e.order_id as "order", ${ms('e.occurred_at', 'at')} from cert_payment_events e join payment_accounts k on k.id = e.account_id where e.outcome in ('wrong_account', 'unknown_order') order by e.occurred_at desc limit 200`),
    findOrder: (text) => q(`select o.id, o.customer_id as customer, o.product_id as product, o.status, o.amount, (o.contract->>'general')::int as "listPrice", o.audience, o.currency, o.refunded_amount as "refundedAmount",
        x.seller, x.payee, x.certifier, json_build_object('stopped', k.stopped_at is not null, 'ended', k.ended_at is not null, 'label', k.label, 'holder', k.holder, 'provider', k.provider, 'mode', k.mode, 'ref', k.ref) as account, o.provider_ref as "paymentRef", o.duplicate_ref as "duplicateRef", o.attention,
        ${ms('o.created_at', 'createdAt')}, ${ms('o.paid_at', 'paidAt')}, ${ms('o.closed_at', 'closedAt')}, ${ms('o.canceled_at', 'canceledAt')}, ${ms('o.refund_asked_at', 'refundAskedAt')}, ${ms('o.refunded_at', 'refundedAt')},
        coalesce((select json_agg(json_build_object('type', e.type, 'ref', e.ref, 'amount', e.amount, 'outcome', e.outcome, 'at', round(extract(epoch from e.occurred_at) * 1000)::float8) order by e.occurred_at, e.processed_at) from cert_payment_events e where e.order_id = o.id), '[]') as events
      from cert_orders o join cert_parties x on x.id = o.parties_id join payment_accounts k on k.id = o.account_id where $1 = '' or o.id::text = $1 or o.provider_ref = $1 or o.duplicate_ref = $1 order by o.created_at desc limit 50`, [text]),
    // 運営が障害の対応をするときに見る。答えや点数は出さない。
    attempts: (order) => q(`select a.id, ${ms('a.started_at', 'startedAt')}, ${ms('a.submitted_at', 'submittedAt')}, a.voided is not null as voided, coalesce((a.result->>'passed')::boolean, false) as passed, ${ms('a.held_at', 'heldAt')}, ${ms('a.canceled_at', 'canceledAt')}, c.number as credential from cert_attempts a join cert_entitlements e on e.id = a.entitlement_id left join cert_credentials c on c.attempt_id = a.id where e.order_id = $1 order by a.started_at`, [order]),
    bank: async (track) => Promise.all(((await q(`select ${QUESTION}, evidence, track, retired_at is not null as retired, materials_ready as "materialsReady", details,
        coalesce((select json_agg(json_build_object('version', r.version, 'decision', r.decision, 'comment', r.comment, 'by', r.approver_name, 'hash', r.content_hash, 'at', round(extract(epoch from r.decided_at) * 1000)::float8) order by r.id) from cert_question_reviews r where r.question_id = c.id), '[]') as reviews
      from cert_questions c where track = $1 and version = (select max(version) from cert_questions n where n.id = c.id) order by field, id`, [track])) as unknown as (BankQuestion & { evidence: string[] })[]).map(async (x) => ({ ...x, hash: await contentHash(content(x)) }))),
    addQuestion: async (n) => {
      const [{ v }] = (await q('select coalesce(max(version), 0) + 1 as v from cert_questions where id = $1', [n.id])) as { v: number }[];
      await q(`insert into cert_questions (id, version, track, field, body, choices, answer, critical, group_name, evidence, materials_ready, details) values ($1, $2, $3, $4, $5, $6::text[], $7, $8, $9, $10::text[], $11, $12::text::jsonb)`,
        [n.id, v, n.track, n.field, n.text, n.choices, n.answer, n.critical, n.group, n.evidence, n.materialsReady, JSON.stringify(n.details)]);
      return v;
    },
    reviewQuestion: async (r) => {
      // 見ていた間に新しい版ができていたら、承認しない。
      const last = one<BankQuestion & { evidence: string[] }>(await q(`select ${QUESTION}, evidence, details from cert_questions where id = $1 order by version desc limit 1 for update`, [r.id]));
      if (!last || last.version !== r.version || (r.decision === 'approve' && !last.evidence.length)) return false;
      const now = contentOf(content(last));
      if (await contentHash(now) !== r.hash) return false;
      await q(`insert into cert_question_reviews (question_id, version, decision, comment, reviewer_id, content_hash, snapshot, approver_name, decided_at, source) values ($1, $2, $3, $4, $5, $6, $7::text::jsonb, $8, ${at(9)}, $10)`,
        [r.id, r.version, r.decision, r.comment, r.by, r.hash, JSON.stringify(now), r.approver, r.decidedAt, r.source]);
      if (r.decision === 'approve') await q('update cert_questions set approved_by = coalesce(approved_by, $3), approved_at = coalesce(approved_at, now()), retired_at = null where id = $1 and version = $2', [r.id, r.version, r.by]);
      else await q('update cert_questions set retired_at = coalesce(retired_at, now()) where id = $1 and version = $2 and approved_at is not null', [r.id, r.version]);
      return true;
    },
  };
}
