import type { Attempt, Credential, Entitlement, Policy, Qualification, Question, Review, Store } from './certification.ts';
import type { Membership, Order, OrderStore, Parties, Price, Product, Settings } from './orders.ts';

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

const ATTEMPT = `id, candidate_id as "candidateId", track, policy_version as "policyVersion", entitlement_id as "entitlementId", revision,
  ${ms('started_at', 'startedAt')}, ${ms('ends_at', 'endsAt')}, ${ms('submitted_at', 'submittedAt')}, items, result, voided, history`;
const toAttempt = (r: Row): Attempt => ({ ...(r as unknown as Attempt), startedAt: Math.round(r.startedAt as number), endsAt: Math.round(r.endsAt as number), submittedAt: whole(r.submittedAt as number | null) });
const QUESTION = 'id, version, track, field, body as text, choices, answer, critical, group_name as "group", approved_at is not null as approved';
const RIGHT = `id, candidate_id as "candidateId", track, max_attempts as "maxAttempts", ${ms('expires_at', 'expiresAt')}, ${ms('revoked_at', 'revokedAt')}, order_id as "orderId"`;
const CREDENTIAL = `number, attempt_id as "attemptId", candidate_id as "candidateId", track, ${ms('issued_at', 'issuedAt')}, ${ms('expires_at', 'expiresAt')}, ${ms('revoked_at', 'revokedAt')}`;

export function certificationStore(q: Query): Store {
  const freed = async () => new Set((await q('select id, version from cert_questions where freed_at is not null')).map((r) => `${r.id}@${r.version}`));
  return {
    qualification: async (track) => one<Qualification>(await q('select track, name, prefix, certifier, examiner, requires, study from cert_qualifications where track = $1', [track])),
    policy: async (track, version) => {
      const r = one<Row>(await q(`select track, version, status, minutes, blueprint, pass_rate::float8 as "passRate", safety_field, safety_min, critical_count as "criticalCount",
        needs_review as "needsReview", valid_months as "validMonths", retake_after_hours as "retakeAfterHours"
        from cert_policies where track = $1 and (version = $2 or ($2::text is null and status = 'approved'))`, [track, version ?? null]));
      if (!r) return null;
      const { safety_field, safety_min, status, ...rest } = r;
      return { ...rest, status: status === 'approved' ? 'approved' : 'draft', safety: { field: safety_field, min: safety_min } } as unknown as Policy;
    },
    // 誤りの見つかった問題は、新しい試験には出さない。
    questions: async (track) => (await q(`select ${QUESTION} from cert_questions c where track = $1 and approved_at is not null and freed_at is null
      and version = (select max(version) from cert_questions n where n.id = c.id and n.approved_at is not null)`, [track])) as unknown as Question[],
    question: async (id, version) => one<Question>(await q(`select ${QUESTION} from cert_questions where id = $1 and version = $2`, [id, version])),
    entitlements: async (c, t) => (await q(`select ${RIGHT} from cert_entitlements where candidate_id = $1 and track = $2`, [c, t])) as unknown as Entitlement[],
    attempts: async (c, t) => (await q(`select ${ATTEMPT} from cert_attempts where candidate_id = $1 and track = $2 order by started_at`, [c, t])).map(toAttempt),
    attempt: async (id) => { const r = one<Row>(await q(`select ${ATTEMPT} from cert_attempts where id = $1`, [id])); return r && toAttempt(r); },
    attemptsWithQuestion: async (id, version) => (await q(`select ${ATTEMPT} from cert_attempts where items @> $1::text::jsonb`, [JSON.stringify([{ questionId: id, version }])])).map(toAttempt),
    freeQuestion: async (id, version) => { await q('update cert_questions set freed_at = coalesce(freed_at, now()) where id = $1 and version = $2', [id, version]); return freed(); },
    freedQuestions: freed,
    saveAttempt: async (a, expected) => {
      const json = [JSON.stringify(a.items), a.result && JSON.stringify(a.result), a.voided && JSON.stringify(a.voided), JSON.stringify(a.history)];
      const rows = expected === null
        ? await q(`insert into cert_attempts (id, candidate_id, track, policy_version, entitlement_id, revision, started_at, ends_at, submitted_at, items, result, voided, history)
            values ($1, $2, $3, $4, $5, $6, ${at(7)}, ${at(8)}, ${at(9)}, $10::text::jsonb, $11::text::jsonb, $12::text::jsonb, $13::text::jsonb) on conflict do nothing returning id`,
        [a.id, a.candidateId, a.track, a.policyVersion, a.entitlementId, a.revision, a.startedAt, a.endsAt, a.submittedAt, ...json])
        : await q(`update cert_attempts set revision = $2, submitted_at = ${at(3)}, items = $4::text::jsonb, result = $5::text::jsonb, voided = $6::text::jsonb, history = $7::text::jsonb where id = $1 and revision = $8 returning id`,
          [a.id, a.revision, a.submittedAt, ...json, expected]);
      return rows.length === 1;
    },
    review: async (id) => one<Review>(await q(`select attempt_id as "attemptId", decision, reviewer_id as "reviewerId", ${ms('reviewed_at', 'at')} from cert_reviews where attempt_id = $1`, [id])),
    credentialByAttempt: async (id) => one<Credential>(await q(`select ${CREDENTIAL} from cert_credentials where attempt_id = $1`, [id])),
    credentialByNumber: async (n) => one<Credential>(await q(`select ${CREDENTIAL} from cert_credentials where number = $1`, [n])),
    saveCredential: async (c) => { await q(`insert into cert_credentials (number, attempt_id, candidate_id, track, issued_at, expires_at) values ($1, $2, $3, $4, ${at(5)}, ${at(6)})`, [c.number, c.attemptId, c.candidateId, c.track, c.issuedAt, c.expiresAt]); },
  };
}

const ORDER = `o.id, o.candidate_id as "candidateId", o.product_id as "productId", p.track, o.price_id as "priceId", o.audience, o.amount, o.status, ${ms('o.created_at', 'createdAt')}, ${ms('o.paid_at', 'paidAt')},
  o.provider_ref as "providerRef", o.fee, o.refunded_amount as "refundedAmount", o.attention,
  json_build_object('operator', x.operator, 'seller', x.seller, 'payee', x.payee, 'certifier', x.certifier, 'examiner', x.examiner, 'contentOwner', x.content_owner, 'dataController', x.data_controller) as parties
  from cert_orders o join cert_products p on p.id = o.product_id join cert_parties x on x.id = o.parties_id`;
const PARTIES = 'operator, seller, payee, certifier, examiner, content_owner as "contentOwner", data_controller as "dataController"';

export function orderStore(q: Query): OrderStore {
  return {
    product: async (id) => one<Product>(await q('select id, kind, track, name, attempts, window_days as "windowDays" from cert_products where id = $1', [id])),
    prices: async (id) => (await q(`select id, product_id as "productId", audience, kind, amount, ${ms('starts_at', 'startsAt')}, ${ms('ends_at', 'endsAt')}, status from cert_prices where product_id = $1`, [id])) as unknown as Price[],
    parties: async (track) => (await q(`select ${PARTIES} from cert_parties where id = (select parties_id from cert_products where track = $1 order by id limit 1)`, [track]))[0] as unknown as Parties,
    settings: async () => (await q('select member_min_paid_months as "memberMinPaidMonths", pending_minutes as "pendingMinutes" from cert_settings'))[0] as unknown as Settings ?? { memberMinPaidMonths: 3, pendingMinutes: 60 },
    membership: async (c) => {
      const r = one<{ paidMonths: number; paidThrough: number }>(await q(`select paid_months as "paidMonths", ${ms('paid_through', 'paidThrough')} from cert_member_checks where candidate_id = $1`, [c]));
      return (r ? { state: 'active', ...r } : { state: 'none', paidMonths: 0, paidThrough: null }) as Membership;
    },
    orders: async (c) => (await q(`select ${ORDER} where o.candidate_id = $1 order by o.created_at`, [c])) as unknown as Order[],
    order: async (id) => one<Order>(await q(`select ${ORDER} where o.id = $1`, [id])),
    saveOrder: async (o) => {
      await q(`insert into cert_orders (id, candidate_id, product_id, price_id, parties_id, audience, amount, status, created_at, paid_at, provider_ref, fee, refunded_amount, attention)
        values ($1, $2, $3, $4, (select parties_id from cert_products where id = $3), $5, $6, $7, ${at(8)}, ${at(9)}, $10, $11, $12, $13)
        on conflict (id) do update set status = excluded.status, paid_at = excluded.paid_at, provider_ref = excluded.provider_ref, fee = excluded.fee, refunded_amount = excluded.refunded_amount, attention = excluded.attention`,
      [o.id, o.candidateId, o.productId, o.priceId, o.audience, o.amount, o.status, o.createdAt, o.paidAt, o.providerRef, o.fee, o.refundedAmount, o.attention]);
    },
    eventDone: async (id) => (await q('select 1 from cert_payment_events where id = $1', [id])).length > 0,
    markEvent: async (id) => { await q("insert into cert_payment_events (id, type) values ($1, 'done') on conflict do nothing", [id]); },
    addEntitlement: async (e) => (await q(`insert into cert_entitlements (id, candidate_id, track, max_attempts, expires_at, order_id) values ($1, $2, $3, $4, ${at(5)}, $6) on conflict do nothing returning id`, [e.id, e.candidateId, e.track, e.maxAttempts, e.expiresAt, e.orderId])).length === 1,
    entitlementByOrder: async (id) => one<Entitlement>(await q(`select ${RIGHT} from cert_entitlements where order_id = $1`, [id])),
    revokeEntitlement: async (id, t) => { await q(`update cert_entitlements set revoked_at = ${at(2)} where id = $1`, [id, t]); },
  };
}
