/*
  2026-12-26: 資格の共通のしくみ（試作）。呼吸検定・呼吸マネージャーなど、どの資格でも同じ流れで使う。
    受験を始める → 1問ずつ答える → 提出 → 採点 → （審査） → 認定 → 番号で確かめる

  ここは決まりだけを持つ。DBや画面を知らないので、サーバーでもテストでも同じように動く。
  まだどこからも呼んでいない（配備していない）。

  守ること
  - 正答は返さない。問題を返すときは PublicQuestion に詰め替え、採点はここで行う。
  - 時刻はサーバーの時計だけを使う。画面から送られた時刻や点数は受け取らない。
  - 承認された問題と、承認された制度だけを使う。無ければ始められない。
  - 受験権（申込・決済・本人確認が済んだ記録）が無い人は始められない。回数もサーバーで数える。
  - 受験者は番号で扱う。名前・メール・健康の情報は受け取らない。
*/

export type Track = 'kentei' | 'manager';

export interface Policy {
  track: Track;
  version: string;
  /** approved でなければ受験を始められない。金額・合格点などは大橋さんが決める。 */
  status: 'draft' | 'approved';
  minutes: number;
  /** 分野ごとの出題数。 */
  blueprint: Record<string, number>;
  passRate: number;
  /** 安全の分野だけに求める正解数。 */
  safety: { field: string; min: number };
  /** 救急・中止の判断を問う必須問題の数。毎回必ず出し、全部正解でなければ合格にしない。 */
  criticalCount: number;
  /** 筆記のあとに人の審査がいる資格か。 */
  needsReview: boolean;
  /** 認定が続く月数。0 は期限なし。 */
  validMonths: number;
  retakeAfterDays: number;
}

export interface Question {
  id: string;
  version: number;
  track: Track;
  field: string;
  text: string;
  choices: string[];
  answer: number;
  /** 救急・中止の判断を問う必須問題か。安全の分野だけに付ける。 */
  critical: boolean;
  approved: boolean;
}
export type PublicQuestion = { number: number; total: number; text: string; choices: string[]; picked: number | null };

export interface Attempt {
  id: string;
  candidateId: string;
  track: Track;
  policyVersion: string;
  entitlementId: string;
  /** 保存のたびに1つ増える。古い画面からの上書きを防ぐ。 */
  revision: number;
  startedAt: number;
  endsAt: number;
  submittedAt: number | null;
  /** order は、その人に見せる選択肢の並び。 */
  items: { questionId: string; version: number; order: number[]; picked: number | null }[];
  result: Result | null;
}
export interface Result { correct: number; total: number; safetyCorrect: number; criticalOk: boolean; passed: boolean; byField: Record<string, { correct: number; total: number }> }
/** 受験権。本人確認・申込・決済が済んだことを、サーバーの別のしくみが書く。 */
export interface Entitlement { id: string; candidateId: string; track: Track; maxAttempts: number; expiresAt: number }
export interface Credential { number: string; attemptId: string; candidateId: string; track: Track; issuedAt: number; expiresAt: number | null; revokedAt: number | null }
export interface Review { attemptId: string; decision: 'approved' | 'rejected'; reviewerId: string; at: number }

export interface Store {
  policy(track: Track): Promise<Policy | null>;
  questions(track: Track): Promise<Question[]>;
  question(id: string, version: number): Promise<Question | null>;
  entitlement(candidateId: string, track: Track): Promise<Entitlement | null>;
  attempts(candidateId: string, track: Track): Promise<Attempt[]>;
  attempt(id: string): Promise<Attempt | null>;
  /** expected と今の revision が違えば保存せず false を返す。 */
  saveAttempt(a: Attempt, expected: number | null): Promise<boolean>;
  review(attemptId: string): Promise<Review | null>;
  credentialByAttempt(attemptId: string): Promise<Credential | null>;
  credentialByNumber(number: string): Promise<Credential | null>;
  saveCredential(c: Credential): Promise<void>;
}
export interface Env { store: Store; now: () => number; random: () => number; newId: () => string }

export class CertificationError extends Error {
  constructor(readonly code: 'not_open' | 'no_entitlement' | 'no_attempts_left' | 'conflict' | 'not_enough_questions' | 'too_soon' | 'not_found' | 'closed' | 'bad_choice' | 'not_passed' | 'waiting_review', message: string) { super(message); }
}
const fail = (code: CertificationError['code'], message: string): never => { throw new CertificationError(code, message); };
const DAY = 86_400_000;

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function owned(env: Env, attemptId: string, candidateId: string): Promise<Attempt> {
  const a = await env.store.attempt(attemptId);
  // 他人の受験は「無い」と答える。あることも教えない。
  if (!a || a.candidateId !== candidateId) return fail('not_found', '受験の記録が見つかりません。');
  return a;
}

/** 受験を始める。途中の受験があれば、同じ問題・同じ残り時間でその続きを返す。 */
export async function startAttempt(env: Env, candidateId: string, track: Track): Promise<Attempt> {
  const policy = await env.store.policy(track);
  if (!policy || policy.status !== 'approved') return fail('not_open', 'この試験は、まだ受け付けていません。');
  const right = await env.store.entitlement(candidateId, track);
  if (!right || right.candidateId !== candidateId || right.track !== track) return fail('no_entitlement', '受験の申込が確認できません。');
  const past = await env.store.attempts(candidateId, track);
  for (const a of past) {
    if (a.submittedAt === null && env.now() < a.endsAt) return a;
    // 時間が切れたまま閉じた受験は、そこまでの答えで採点しておく。
    if (a.submittedAt === null) await submitAttempt(env, a.id, candidateId);
  }
  if (env.now() >= right.expiresAt) fail('no_entitlement', '受験できる期限が過ぎています。');
  if (past.filter((a) => a.entitlementId === right.id).length >= right.maxAttempts) fail('no_attempts_left', '受けられる回数が残っていません。');
  const last = Math.max(0, ...past.map((a) => a.startedAt));
  if (last && env.now() < last + policy.retakeAfterDays * DAY) fail('too_soon', 'もう一度受けられる日が、まだ来ていません。');

  const pool = (await env.store.questions(track)).filter((q) => q.approved && q.track === track);
  const seen = new Set(past.flatMap((a) => a.items.map((i) => i.questionId)));
  const picked: Question[] = [];
  for (const [field, count] of Object.entries(policy.blueprint)) {
    const inField = shuffled(pool.filter((q) => q.field === field), env.random);
    // 前に出た問題は、後回しにする。
    const sorted = [...inField.filter((q) => !seen.has(q.id)), ...inField.filter((q) => seen.has(q.id))];
    const must = field === policy.safety.field ? policy.criticalCount : 0;
    const critical = sorted.filter((q) => q.critical).slice(0, must);
    const rest = sorted.filter((q) => !q.critical).slice(0, count - must);
    if (critical.length < must || critical.length + rest.length < count) fail('not_enough_questions', `承認された問題が足りません（${field}）。`);
    picked.push(...critical, ...rest);
  }
  const startedAt = env.now();
  const attempt: Attempt = {
    id: env.newId(), candidateId, track, policyVersion: policy.version, entitlementId: right.id, revision: 1, startedAt,
    endsAt: startedAt + policy.minutes * 60_000, submittedAt: null, result: null,
    items: shuffled(picked, env.random).map((q) => ({ questionId: q.id, version: q.version, order: shuffled(q.choices.map((_, i) => i), env.random), picked: null })),
  };
  if (!(await env.store.saveAttempt(attempt, null))) {
    // ほとんど同時に2回押されたとき。先に始まった方を返す。
    const open = (await env.store.attempts(candidateId, track)).find((a) => a.submittedAt === null);
    return open ?? fail('conflict', 'もう一度お試しください。');
  }
  return attempt;
}

/** 1問だけ返す。正答・分野・問題の番号（ID）は返さない。 */
export async function readQuestion(env: Env, attemptId: string, candidateId: string, index: number): Promise<PublicQuestion> {
  const a = await owned(env, attemptId, candidateId);
  if (a.submittedAt !== null || env.now() >= a.endsAt) fail('closed', 'この受験は終わっています。');
  const item = a.items[index] ?? fail('not_found', '問題が見つかりません。');
  const q = (await env.store.question(item.questionId, item.version)) ?? fail('not_found', '問題が見つかりません。');
  return { number: index + 1, total: a.items.length, text: q.text, choices: item.order.map((i) => q.choices[i]), picked: item.picked };
}

/** 答えを1つ保存する。合っているかどうかは返さない。 */
export async function saveAnswer(env: Env, attemptId: string, candidateId: string, index: number, choice: number): Promise<void> {
  const a = await owned(env, attemptId, candidateId);
  if (a.submittedAt !== null || env.now() >= a.endsAt) fail('closed', '時間が過ぎたため、答えを変えられません。');
  const item = a.items[index] ?? fail('not_found', '問題が見つかりません。');
  if (!Number.isInteger(choice) || choice < 0 || choice >= item.order.length) fail('bad_choice', '選択肢が正しくありません。');
  const saved = await env.store.saveAttempt({ ...a, revision: a.revision + 1, items: a.items.map((x, i) => (i === index ? { ...x, picked: choice } : x)) }, a.revision);
  if (!saved) fail('conflict', '別の画面で変更されました。画面を読み直してください。');
}

/** 提出して採点する。2回呼んでも、最初の結果を返す。 */
export async function submitAttempt(env: Env, attemptId: string, candidateId: string): Promise<Result> {
  const a = await owned(env, attemptId, candidateId);
  if (a.result) return a.result;
  const policy = (await env.store.policy(a.track)) ?? fail('not_open', '制度の記録がありません。');
  const byField: Result['byField'] = {};
  let criticalOk = true;
  for (const item of a.items) {
    const q = (await env.store.question(item.questionId, item.version)) ?? fail('not_found', '問題が見つかりません。');
    const f = (byField[q.field] ??= { correct: 0, total: 0 });
    f.total += 1;
    if (item.picked !== null && item.order[item.picked] === q.answer) f.correct += 1;
    else if (q.critical) criticalOk = false;
  }
  const correct = Object.values(byField).reduce((n, f) => n + f.correct, 0);
  const safetyCorrect = byField[policy.safety.field]?.correct ?? 0;
  const total = a.items.length;
  const result: Result = { correct, total, safetyCorrect, criticalOk, byField, passed: criticalOk && correct >= Math.ceil(total * policy.passRate - 1e-9) && safetyCorrect >= policy.safety.min };
  const saved = await env.store.saveAttempt({ ...a, revision: a.revision + 1, submittedAt: Math.min(env.now(), a.endsAt), result }, a.revision);
  if (!saved) {
    // 採点中に別の画面から答えか提出が届いた。最新の記録で1回だけやり直す。
    const latest = await owned(env, attemptId, candidateId);
    if (latest.result) return latest.result;
    return submitAttempt(env, attemptId, candidateId);
  }
  return result;
}

export interface PublicResult { passed: boolean; correct: number; total: number; groups: { name: string; correct: number; total: number }[]; safetyReview: boolean }
/**
 * 受験者に見せる結果。問題数が3問より少ない分野は、正解数がそのまま正誤になるので「その他」にまとめる。
 * まとめても3問に届かないときは、分野ごとの数を出さない。
 */
export function publicResult(r: Result): PublicResult {
  const MIN = 3;
  const all = Object.entries(r.byField).map(([name, v]) => ({ name, ...v }));
  const groups = all.filter((g) => g.total >= MIN);
  const small = all.filter((g) => g.total < MIN);
  if (small.length) groups.push(small.reduce((o, g) => ({ name: 'その他', correct: o.correct + g.correct, total: o.total + g.total }), { name: 'その他', correct: 0, total: 0 }));
  const safe = groups.every((g) => g.total >= MIN) && small.length !== 1;
  return { passed: r.passed, correct: r.correct, total: r.total, groups: safe ? groups : [], safetyReview: !r.passed && !r.criticalOk };
}

function addMonths(ms: number, months: number): number {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}

const PREFIX: Record<Track, string> = { kentei: 'BK', manager: 'BM' };
const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** 合格と、必要なら審査が済んだ人に認定番号を出す。番号は推測しにくい並びにし、受験者の情報を含めない。 */
export async function issueCredential(env: Env, attemptId: string, candidateId: string): Promise<Credential> {
  const a = await owned(env, attemptId, candidateId);
  if (!a.result?.passed) return fail('not_passed', '合格の記録がありません。');
  const already = await env.store.credentialByAttempt(attemptId);
  if (already) return already;
  const policy = (await env.store.policy(a.track)) ?? fail('not_open', '制度の記録がありません。');
  if (policy.needsReview && (await env.store.review(attemptId))?.decision !== 'approved') fail('waiting_review', '実技の審査が終わっていません。');
  let number = '';
  do {
    const s = Array.from({ length: 10 }, () => LETTERS[Math.floor(env.random() * LETTERS.length)]).join('');
    number = `${PREFIX[a.track]}-${s.slice(0, 5)}-${s.slice(5)}`;
  } while (await env.store.credentialByNumber(number));
  const issuedAt = env.now();
  const c: Credential = { number, attemptId, candidateId, track: a.track, issuedAt, expiresAt: policy.validMonths ? addMonths(issuedAt, policy.validMonths) : null, revokedAt: null };
  await env.store.saveCredential(c);
  return c;
}

export type Verification = { status: 'valid' | 'expired' | 'revoked'; track: Track; issuedOn: string; expiresOn: string | null } | { status: 'not_found' };

/** だれでも番号で確かめられる。名前や受験者の番号、点数は返さない。 */
export async function verifyCredential(env: Pick<Env, 'store' | 'now'>, raw: string): Promise<Verification> {
  const number = raw.trim().toUpperCase().replace(/[‐‑–—ー－]/g, '-');
  if (!/^(BK|BM)-[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/.test(number)) return { status: 'not_found' };
  const c = await env.store.credentialByNumber(number);
  if (!c) return { status: 'not_found' };
  // 日付は日本時間で示す。
  const day = (ms: number) => new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);
  const status = c.revokedAt !== null ? 'revoked' : c.expiresAt !== null && env.now() >= c.expiresAt ? 'expired' : 'valid';
  return { status, track: c.track, issuedOn: day(c.issuedAt), expiresOn: c.expiresAt === null ? null : day(c.expiresAt) };
}
