/*
  2026-12-26: 検定の共通のしくみ（試作）。呼吸検定・呼吸マネージャーのほか、ヨガ検定などを足しても同じ流れで使う。
    受験を始める → 1問ずつ答える → 提出 → 採点 → （審査） → 認定 → 番号で確かめる
  資格の名前、番号の頭文字、認定主体、必要な前の資格は、すべて設定（Qualification）に置く。

  ここは決まりだけを持つ。DBや画面を知らないので、サーバーでもテストでも同じように動く。
  まだどこからも呼んでいない（配備していない）。

  守ること
  - 正答は返さない。問題を返すときは PublicQuestion に詰め替え、採点はここで行う。
  - 時刻はサーバーの時計だけを使う。画面から送られた時刻や点数は受け取らない。
  - 承認された問題と、承認された制度だけを使う。無ければ始められない。
  - 受験権（申込・決済・本人確認が済んだ記録）が無い人は始められない。回数もサーバーで数える。
  - 受験者は番号で扱う。名前・メール・健康の情報は受け取らない。
*/

/** 資格の番号。種類を足すときは Qualification を1行足す（コードは変えない）。 */
export type Track = string;

export interface Qualification {
  track: Track;
  name: string;
  /** 認定番号の頭文字。大文字2〜4字。 */
  prefix: string;
  /** 認定主体と試験の実施主体。資格ごとに違ってよい（別の団体が認定する資格を混ぜない）。 */
  certifier: string;
  examiner: string;
  /** 先に合格していなければ受けられない資格。 */
  requires: Track[];
  /** 分野ごとの、復習に使う教科書のページ。 */
  study: Record<string, { label: string; href: string }[]>;
}

/** 必須問題の領域。合否は、総合点・安全の点とは別に決める。 */
export const CRITICAL_TOPICS = {
  stop: '練習をやめる状況',
  emergency: '救急に連絡する状況',
  hold: '苦しいときに息止めを続けない判断',
  scope: '医療と呼吸指導の区別',
  refer: '自分の範囲を超えたときの対応',
} as const;
export type CriticalTopic = keyof typeof CRITICAL_TOPICS;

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
  /**
   * 必須問題の数。毎回必ず出し、全部正解でなければ合格にしない。領域が重ならないように選ぶ。
   * どの問題が必須かは、受験を始めたときにくじで決めて記録し（items の must）、あとから変えない。
   * 必須に選ばれなかった候補は、ふつうの1問として、全体と安全の点にだけ数える。
   */
  criticalCount: number;
  /** 必須問題に、毎回かならず1問入れる領域。 */
  criticalAlways?: CriticalTopic | null;
  /**
   * 同じ試験に一緒に出さない問題の番号の組。片方が、もう片方の答えの手がかりになるときに使う。
   * 問題の中身（group）ではなくここに置くので、承認ずみの問題の版を上げずに足せる。
   */
  apart?: readonly (readonly [string, string])[];
  /** 筆記のあとに人の審査がいる資格か。 */
  needsReview: boolean;
  /** 認定が続く月数。0 は期限なし。 */
  validMonths: number;
  retakeAfterHours: number;
}

export interface Question {
  id: string;
  version: number;
  track: Track;
  field: string;
  text: string;
  choices: string[];
  answer: number;
  /** 必須にできる問題なら、その領域。安全の分野の問題は、必須に選ばれなければ、ふつうの問題として出す。安全のほかの分野の問題は、必須に選ばれたときだけ出す（間違えても合否に響かない出し方をしない）。 */
  critical: CriticalTopic | null;
  /** 互いに答えのヒントになる問題の組。1回の試験には、同じ組から1問だけ出す。 */
  group?: string | null;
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
  items: { questionId: string; version: number; order: number[]; picked: number | null; must: boolean }[];
  result: Result | null;
  /** 運営側の障害で無効にした受験。回数にも、合否にも数えない。 */
  voided: { at: number; by: string; reason: string } | null;
  /** 問題の誤りで採点し直す前の結果。消さずに残す。 */
  history: { at: number; by: string; reason: string; before: Result }[];
  /** 必須の問題に誤りが見つかったとき、同じ領域の別の問題で確かめた記録。 */
  supplement?: { questionId: string; version: number; order: number[]; picked: number | null; right: boolean }[];
  /** 運営が、結果を保留にした時刻。合格を取り消した時刻。どちらも、得点の記録は変えない。 */
  heldAt?: number | null; canceledAt?: number | null;
}
/** 総合・安全・必須の3つを別々に判定し、3つともそろったときだけ合格。 */
export interface Result { correct: number; total: number; safetyCorrect: number; overallOk: boolean; safetyOk: boolean; criticalOk: boolean; passed: boolean; byField: Record<string, { correct: number; total: number }>; /** 誤りのあった必須の問題の領域。別の問題で確かめるまで、合格証を出さない。 */ pending?: CriticalTopic[] }
/** 受験権。本人確認・申込・決済が済んだことを、サーバーの別のしくみが書く。 */
export interface Entitlement {
  id: string; candidateId: string; track: Track; maxAttempts: number; expiresAt: number;
  /** 返金などで止めた時刻。止めた受験権では始められない。 */
  revokedAt: number | null;
  /** もとになった注文。1つの注文から受験権は1つだけ。 */
  orderId: string | null;
}
export interface Credential { number: string; attemptId: string; candidateId: string; track: Track; issuedAt: number; expiresAt: number | null; revokedAt: number | null; heldAt?: number | null }
export interface Review { attemptId: string; decision: 'approved' | 'rejected'; reviewerId: string; at: number }

export interface Store {
  qualification(track: Track): Promise<Qualification | null>;
  /** 版を指定しなければ、今受け付けている制度。 */
  policy(track: Track, version?: string): Promise<Policy | null>;
  questions(track: Track): Promise<Question[]>;
  question(id: string, version: number): Promise<Question | null>;
  entitlements(candidateId: string, track: Track): Promise<Entitlement[]>;
  attempts(candidateId: string, track: Track): Promise<Attempt[]>;
  attempt(id: string): Promise<Attempt | null>;
  attemptsWithQuestion(questionId: string, version: number): Promise<Attempt[]>;
  /** 誤りのあった問題として記録し、これまでに記録した全部を「番号@版」で返す。 */
  freeQuestion(questionId: string, version: number): Promise<ReadonlySet<string>>;
  freedQuestions(): Promise<ReadonlySet<string>>;
  /** expected と今の revision が違えば保存せず false を返す。 */
  saveAttempt(a: Attempt, expected: number | null): Promise<boolean>;
  review(attemptId: string): Promise<Review | null>;
  credentialByAttempt(attemptId: string): Promise<Credential | null>;
  credentialByNumber(number: string): Promise<Credential | null>;
  saveCredential(c: Credential): Promise<void>;
}
export interface Env { store: Store; now: () => number; random: () => number; newId: () => string }

export class CertificationError extends Error {
  constructor(readonly code: 'not_open' | 'no_entitlement' | 'no_attempts_left' | 'conflict' | 'not_enough_questions' | 'too_soon' | 'not_found' | 'closed' | 'bad_choice' | 'not_passed' | 'waiting_review' | 'needs_prerequisite' | 'too_late' | 'needs_supplement' | 'checking', message: string) { super(message); }
}
const fail = (code: CertificationError['code'], message: string): never => { throw new CertificationError(code, message); };
const HOUR = 3_600_000;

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
  refuseChecking([a]);
  return a;
}

export type Standing = 'held' | 'canceled';
/** 保留中か、合格を取り消した受験があるか。 */
export const standingOf = (list: readonly Attempt[]): Standing | null => (list.some((a) => a.canceledAt) ? 'canceled' : list.some((a) => a.heldAt) ? 'held' : null);
/** 保留や取消しのあとは、結果も合格証も出さず、受け直しや申込みもさせない（どう扱うかは、連盟が決めて知らせる）。 */
export function refuseChecking(list: readonly Attempt[]): void {
  const s = standingOf(list);
  if (s) fail('checking', s === 'held' ? 'この検定の結果を、連盟が確認しています。確認が終わるまでお待ちください。' : 'この検定の合格は、取り消されています。くわしくは、連盟へ連絡してください。');
}

/** 合格した受験があるか。無効にした受験、保留中の受験、取り消した合格は数えない。 */
export async function hasPassed(store: Pick<Store, 'attempts'>, candidateId: string, track: Track): Promise<boolean> {
  return (await store.attempts(candidateId, track)).some((a) => a.voided === null && a.result?.passed && !standingOf([a]));
}

/** 今使える受験権と、残りの回数。期限の近いものから使う。 */
export async function usableEntitlement(env: Pick<Env, 'store' | 'now'>, candidateId: string, track: Track): Promise<{ right: Entitlement | null; left: number; reason: 'none' | 'expired' | 'used' | null }> {
  const rights = (await env.store.entitlements(candidateId, track)).filter((r) => r.candidateId === candidateId && r.track === track && r.revokedAt === null);
  if (!rights.length) return { right: null, left: 0, reason: 'none' };
  const live = rights.filter((r) => env.now() < r.expiresAt).sort((a, b) => a.expiresAt - b.expiresAt);
  if (!live.length) return { right: null, left: 0, reason: 'expired' };
  const past = (await env.store.attempts(candidateId, track)).filter((a) => a.voided === null);
  for (const right of live) {
    const left = right.maxAttempts - past.filter((a) => a.entitlementId === right.id).length;
    if (left > 0) return { right, left, reason: null };
  }
  return { right: null, left: 0, reason: 'used' };
}

type Picked = { q: Question; must: boolean }[];

/** まだ出していない問題だけで、あと何問つくれるか。同じ組からは1回に1問なので、組は残りの回数までしか数えない。 */
function capacity(pool: readonly Question[], used: ReadonlySet<string>, times: number): number {
  const groups = new Map<string, number>();
  let n = 0;
  for (const q of pool) {
    if (used.has(q.id)) continue;
    if (q.group) groups.set(q.group, (groups.get(q.group) ?? 0) + 1); else n += 1;
  }
  for (const k of groups.values()) n += Math.min(k, times);
  return n;
}

/** 決まりを守った組み合わせを1つ、くじで作る。 */
function draft(pool: readonly Question[], policy: Policy, seen: ReadonlySet<string>, random: () => number): Picked {
  const picked: Picked = [];
  const groups = new Set<string>();
  const add = (q: Question, must: boolean) => { picked.push({ q, must }); if (q.group) groups.add(q.group); };
  const has = (q: Question) => picked.some((p) => p.q.id === q.id);
  // 一緒に出さない問題は、組と同じように、選ぶ時点で外す。あとから点数で避けると、新しい問題が減った回で守れない。
  const near = (q: Question) => (policy.apart ?? []).some(([a, b]) => (a === q.id || b === q.id) && picked.some((p) => p.q.id === (a === q.id ? b : a)));
  const free = (q: Question) => !has(q) && !(q.group && groups.has(q.group)) && !near(q);
  // 前に出た問題は、後回しにする。
  const lot = (qs: Question[]) => { const a = shuffled(qs, random); return [...a.filter((q) => !seen.has(q.id)), ...a.filter((q) => seen.has(q.id))]; };
  const room = (field: string) => policy.blueprint[field] - picked.filter((p) => p.q.field === field).length;

  // 必須問題を先に決める。あとに回すと、同じ組の別の問題に場所をとられることがある。分野は問わず、その分野の出題数に数える。
  const topics = new Set<string>();
  const must = lot(pool.filter((q) => q.critical && policy.blueprint[q.field]));
  const take = (ok: (q: Question) => boolean) => {
    const q = must.find((x) => ok(x) && free(x) && room(x.field) > 0);
    if (q) { topics.add(q.critical!); add(q, true); }
    return !!q;
  };
  if (policy.criticalAlways && policy.criticalCount > 0 && !take((q) => q.critical === policy.criticalAlways)) fail('not_enough_questions', '承認された必須の問題が足りません（毎回出す領域）。');
  while (topics.size < policy.criticalCount) if (!take((q) => !topics.has(q.critical!))) fail('not_enough_questions', '承認された必須の問題が足りません。');

  for (const field of shuffled(Object.keys(policy.blueprint), random).sort((a, b) => Number(b === policy.safety.field) - Number(a === policy.safety.field))) {
    const sorted = lot(pool.filter((q) => q.field === field && (!q.critical || field === policy.safety.field)));
    let left = room(field);
    for (const q of sorted) if (left > 0 && free(q)) { add(q, false); left -= 1; }
    // 組の決まりで足りなくなったときは、試験を止めずに、組を気にせず補う。
    for (const q of sorted) if (left > 0 && !has(q)) { add(q, false); left -= 1; }
    if (left > 0) fail('not_enough_questions', `承認された問題が足りません（${field}）。`);
  }
  return picked;
}

const TRIES = 60;
/**
 * くじを何度か引き、いちばんよい組み合わせを使う。よさの順は、
 * 前と同じ問題が少ない → 同じ組が重ならない → 残りの回でも、新しい問題だけで作れる。
 */
export function pickQuestions(pool: readonly Question[], policy: Policy, seen: ReadonlySet<string>, later: number, random: () => number): Picked {
  let best: Picked = [];
  let least = Infinity;
  for (let i = 0; i < TRIES && least > 0; i += 1) {
    const d = draft(pool, policy, seen, random);
    const groups = d.flatMap(({ q }) => (q.group ? [q.group] : []));
    const used = new Set([...seen, ...d.map(({ q }) => q.id)]);
    const short = later > 0 ? Object.entries(policy.blueprint).reduce((n, [field, count]) => n + Math.max(0, count * later - capacity(pool.filter((q) => q.field === field && (!q.critical || field === policy.safety.field)), used, later)), 0)
      + (policy.criticalAlways ? Math.max(0, later - capacity(pool.filter((q) => q.critical === policy.criticalAlways), used, later)) : 0) : 0;
    const now = new Set(d.map(({ q }) => q.id));
    const near = (policy.apart ?? []).filter(([a, b]) => now.has(a) && now.has(b)).length;
    const cost = d.filter(({ q }) => seen.has(q.id)).length * 10_000 + (groups.length - new Set(groups).size + near) * 100 + short;
    if (cost < least) { best = d; least = cost; }
  }
  return best;
}

/** 受験を始める。途中の受験があれば、同じ問題・同じ残り時間でその続きを返す。 */
export async function startAttempt(env: Env, candidateId: string, track: Track): Promise<Attempt> {
  const policy = await env.store.policy(track);
  if (!policy || policy.status !== 'approved') return fail('not_open', 'この試験は、まだ受け付けていません。');
  const qualification = (await env.store.qualification(track)) ?? fail('not_open', 'この試験は、まだ受け付けていません。');
  const past = await env.store.attempts(candidateId, track);
  for (const a of past) {
    if (a.submittedAt === null && env.now() < a.endsAt) return a;
    // 時間が切れたまま閉じた受験は、そこまでの答えで採点しておく。
    if (a.submittedAt === null) await submitAttempt(env, a.id, candidateId);
  }
  refuseChecking(past);
  for (const need of qualification.requires) {
    if (!(await hasPassed(env.store, candidateId, need))) fail('needs_prerequisite', `先に「${(await env.store.qualification(need))?.name ?? need}」の合格が必要です。`);
  }
  const { right, reason } = await usableEntitlement(env, candidateId, track);
  if (!right) {
    if (reason === 'used') return fail('no_attempts_left', '受けられる回数が残っていません。');
    return fail('no_entitlement', reason === 'expired' ? '受験できる期限が過ぎています。' : '受験の申込が確認できません。');
  }
  const counted = past.filter((a) => a.voided === null);
  const last = Math.max(0, ...counted.map((a) => a.startedAt));
  if (last && env.now() < last + policy.retakeAfterHours * HOUR) fail('too_soon', 'もう一度受けられる時刻が、まだ来ていません。');

  const pool = (await env.store.questions(track)).filter((q) => q.approved && q.track === track);
  const seen = new Set(past.flatMap((a) => a.items.map((i) => i.questionId)));
  const later = right.maxAttempts - counted.filter((a) => a.entitlementId === right.id).length - 1;
  const picked = pickQuestions(pool, policy, seen, later, env.random);
  const startedAt = env.now();
  const attempt: Attempt = {
    id: env.newId(), candidateId, track, policyVersion: policy.version, entitlementId: right.id, revision: 1, startedAt,
    endsAt: startedAt + policy.minutes * 60_000, submittedAt: null, result: null, voided: null, history: [],
    items: shuffled(picked, env.random).map(({ q, must }) => ({ questionId: q.id, version: q.version, order: shuffled(q.choices.map((_, i) => i), env.random), picked: null, must })),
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

/** 採点する。free に入れた問題（誤りが見つかった問題）は、全員を正解として数える。 */
async function grade(env: Env, a: Attempt, free: ReadonlySet<string> = new Set()): Promise<Result> {
  // 受験を始めたときの制度で採点する。途中で合格点が変わっても、受けている人には当てはめない。
  const policy = (await env.store.policy(a.track, a.policyVersion)) ?? fail('not_open', '制度の記録がありません。');
  const byField: Result['byField'] = {};
  let criticalOk = true;
  const pending: CriticalTopic[] = [];
  for (const item of a.items) {
    const q = (await env.store.question(item.questionId, item.version)) ?? fail('not_found', '問題が見つかりません。');
    const f = (byField[q.field] ??= { correct: 0, total: 0 });
    f.total += 1;
    const freed = free.has(`${q.id}@${q.version}`);
    // 点は全員に付けるが、必須の領域を判断できたことにはしない。
    if (freed && item.must && q.critical) pending.push(q.critical);
    if (freed || (item.picked !== null && item.order[item.picked] === q.answer)) f.correct += 1;
    else if (item.must) criticalOk = false;
  }
  const correct = Object.values(byField).reduce((n, f) => n + f.correct, 0);
  const safetyCorrect = byField[policy.safety.field]?.correct ?? 0;
  const total = a.items.length;
  const overallOk = correct >= Math.ceil(total * policy.passRate - 1e-9);
  const safetyOk = safetyCorrect >= policy.safety.min;
  return { correct, total, safetyCorrect, overallOk, safetyOk, criticalOk, byField, passed: overallOk && safetyOk && criticalOk, ...(pending.length ? { pending } : {}) };
}

/** 提出して採点する。2回呼んでも、最初の結果を返す。 */
export async function submitAttempt(env: Env, attemptId: string, candidateId: string): Promise<Result> {
  const a = await owned(env, attemptId, candidateId);
  if (a.result) return a.result;
  if (a.voided) return fail('closed', 'この受験は、無効になっています。');
  const result = await grade(env, a, await env.store.freedQuestions());
  const saved = await env.store.saveAttempt({ ...a, revision: a.revision + 1, submittedAt: Math.min(env.now(), a.endsAt), result }, a.revision);
  // 採点中に別の画面から答えか提出が届いた。最新の記録でやり直す。
  return saved ? result : submitAttempt(env, attemptId, candidateId);
}

/** 運営側の障害で受けられなかった受験を無効にする。回数が戻り、待ち時間も無くなる。合格した受験は無効にできない。 */
export async function voidAttempt(env: Env, attemptId: string, by: string, reason: string): Promise<void> {
  const a = (await env.store.attempt(attemptId)) ?? fail('not_found', '受験の記録が見つかりません。');
  if (a.voided) return;
  if (a.result?.passed) fail('too_late', '合格した受験は無効にできません。');
  if (!reason.trim()) fail('bad_choice', '理由を書いてください。');
  const saved = await env.store.saveAttempt({ ...a, revision: a.revision + 1, submittedAt: a.submittedAt ?? env.now(), voided: { at: env.now(), by, reason } }, a.revision);
  if (!saved) fail('conflict', '記録が変わりました。もう一度お試しください。');
}

/**
 * 問題に誤りが見つかったときの採点し直し。その問題を受けた全員を、正解として数え直す。
 * 点が下がる人はいない。前の結果は消さずに残す。結果が変わった受験だけを返す（本人への知らせに使う）。
 */
export async function regradeQuestion(env: Env, questionId: string, version: number, by: string, reason: string): Promise<{ attemptId: string; nowPassed: boolean }[]> {
  if (!reason.trim()) fail('bad_choice', '理由を書いてください。');
  const free = await env.store.freeQuestion(questionId, version);
  const changed: { attemptId: string; nowPassed: boolean }[] = [];
  for (const { id } of await env.store.attemptsWithQuestion(questionId, version)) {
    for (;;) {
      const a = (await env.store.attempt(id))!;
      if (!a.result || a.voided) break;
      const after = await grade(env, a, free);
      if (after.correct === a.result.correct && (after.pending?.length ?? 0) === (a.result.pending?.length ?? 0)) break;
      const saved = await env.store.saveAttempt({ ...a, revision: a.revision + 1, result: after, history: [...a.history, { at: env.now(), by, reason, before: a.result }] }, a.revision);
      if (!saved) continue;
      changed.push({ attemptId: id, nowPassed: after.passed && !a.result.passed });
      break;
    }
  }
  return changed;
}

export interface PublicResult {
  passed: boolean; correct: number; total: number;
  overallOk: boolean; safetyOk: boolean; criticalOk: boolean;
  groups: { name: string; correct: number; total: number }[];
  review: { field: string; pages: { label: string; href: string }[] }[];
}
/**
 * 受験者に見せる結果。問題数が3問より少ない分野は、正解数がそのまま正誤になるので「その他」にまとめる。
 * まとめても3問に届かないときは、分野ごとの数を出さない。
 * 不合格のときは、復習する分野と教科書のページを添える。どの問題を間違えたかは出さない。
 */
export function publicResult(r: Result, study: Qualification['study'] = {}, passRate = 1, safetyField = '安全'): PublicResult {
  const MIN = 3;
  // DBに入れると項目の並びが変わるので、いつも同じ順（安全を最後）にそろえる。
  const all = Object.entries(r.byField).map(([name, v]) => ({ name, correct: v.correct, total: v.total }))
    .sort((a, b) => Number(a.name === safetyField) - Number(b.name === safetyField) || (a.name < b.name ? -1 : 1));
  const big = all.filter((g) => g.total >= MIN);
  const small = all.filter((g) => g.total < MIN);
  const groups = small.length ? [...big, small.reduce((o, g) => ({ name: 'その他', correct: o.correct + g.correct, total: o.total + g.total }), { name: 'その他', correct: 0, total: 0 })] : big;
  const safe = groups.every((g) => g.total >= MIN) && small.length !== 1;
  // 安全の不合格は合否の理由としていつも伝える。ほかの分野は、正誤が分からない大きさのときだけ。
  const weak = r.passed ? [] : all.filter((g) => (g.name === safetyField ? !r.safetyOk || !r.criticalOk : safe && g.total >= MIN && g.correct / g.total < passRate));
  return {
    passed: r.passed, correct: r.correct, total: r.total, overallOk: r.overallOk, safetyOk: r.safetyOk, criticalOk: r.criticalOk,
    groups: safe ? groups : [], review: weak.map((g) => ({ field: g.name, pages: study[g.name] ?? [] })),
  };
}

export function addMonths(ms: number, months: number): number {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.getTime();
}

/** あと何問、安全の確認が必要か。 */
export const supplementLeft = (a: Pick<Attempt, 'result' | 'supplement'>): number => (a.result?.pending?.length ?? 0) - (a.supplement ?? []).filter((x) => x.right).length;

/** 誤りのあった必須の問題のかわりに、同じ領域の別の問題を1問出す。答えていない問題があれば、それを返す。 */
export async function readSupplement(env: Env, attemptId: string, candidateId: string): Promise<{ left: number; question: PublicQuestion | null }> {
  const a = await owned(env, attemptId, candidateId);
  const left = a.result?.passed && !a.voided ? supplementLeft(a) : 0;
  if (left <= 0) return { left: 0, question: null };
  const done = a.supplement ?? [];
  let item = done.find((x) => x.picked === null);
  if (!item) {
    const freed = await env.store.freedQuestions();
    const used = new Set([...a.items, ...done].map((x) => x.questionId));
    const topic = a.result!.pending![done.filter((x) => x.right).length];
    const pool = (await env.store.questions(a.track)).filter((q) => q.approved && q.critical && !used.has(q.id) && !freed.has(`${q.id}@${q.version}`));
    const q = shuffled(pool.filter((x) => x.critical === topic), env.random)[0] ?? shuffled(pool, env.random)[0] ?? fail('not_enough_questions', '確認に使える問題がありません。連盟から連絡します。');
    item = { questionId: q.id, version: q.version, order: shuffled(q.choices.map((_, i) => i), env.random), picked: null, right: false };
    if (!(await env.store.saveAttempt({ ...a, revision: a.revision + 1, supplement: [...done, item] }, a.revision))) return readSupplement(env, attemptId, candidateId);
  }
  const q = (await env.store.question(item.questionId, item.version)) ?? fail('not_found', '問題が見つかりません。');
  return { left, question: { number: 1, total: left, text: q.text, choices: item.order.map((i) => q.choices[i]), picked: null } };
}

/** 確認の問題に答える。違っていたら、教科書を読み直してから、別の問題で確かめる。 */
export async function answerSupplement(env: Env, attemptId: string, candidateId: string, choice: number): Promise<{ right: boolean; left: number }> {
  const a = await owned(env, attemptId, candidateId);
  const done = a.supplement ?? [];
  const at = done.findIndex((x) => x.picked === null);
  if (at < 0) return fail('closed', '答える問題がありません。');
  const item = done[at];
  if (!Number.isInteger(choice) || choice < 0 || choice >= item.order.length) fail('bad_choice', '選択肢が正しくありません。');
  const q = (await env.store.question(item.questionId, item.version)) ?? fail('not_found', '問題が見つかりません。');
  const right = item.order[choice] === q.answer;
  const next = { ...a, revision: a.revision + 1, supplement: done.map((x, i) => (i === at ? { ...x, picked: choice, right } : x)) };
  if (!(await env.store.saveAttempt(next, a.revision))) fail('conflict', '別の画面で変更されました。画面を読み直してください。');
  return { right, left: supplementLeft(next) };
}

const LETTERS = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

/** 合格と、必要なら審査が済んだ人に認定番号を出す。番号は推測しにくい並びにし、受験者の情報を含めない。 */
export async function issueCredential(env: Env, attemptId: string, candidateId: string): Promise<Credential> {
  const a = await owned(env, attemptId, candidateId);
  if (!a.result?.passed || a.voided) return fail('not_passed', '合格の記録がありません。');
  const already = await env.store.credentialByAttempt(attemptId);
  if (already) return already;
  if (supplementLeft(a) > 0) fail('needs_supplement', '合格証の前に、安全の確認をもう少し行います。');
  const policy = (await env.store.policy(a.track, a.policyVersion)) ?? fail('not_open', '制度の記録がありません。');
  const { prefix } = (await env.store.qualification(a.track)) ?? fail('not_open', '資格の設定がありません。');
  if (policy.needsReview && (await env.store.review(attemptId))?.decision !== 'approved') fail('waiting_review', '実技の審査が終わっていません。');
  let number = '';
  do {
    const s = Array.from({ length: 10 }, () => LETTERS[Math.floor(env.random() * LETTERS.length)]).join('');
    number = `${prefix}-${s.slice(0, 5)}-${s.slice(5)}`;
  } while (await env.store.credentialByNumber(number));
  const issuedAt = env.now();
  const c: Credential = { number, attemptId, candidateId, track: a.track, issuedAt, expiresAt: policy.validMonths ? addMonths(issuedAt, policy.validMonths) : null, revokedAt: null };
  await env.store.saveCredential(c);
  return c;
}

export type Verification = { status: 'valid' | 'expired' | 'revoked' | 'held'; number: string; track: Track; issuedOn: string; expiresOn: string | null } | { status: 'not_found' };

/** だれでも番号で確かめられる。名前や受験者の番号、点数は返さない。 */
export async function verifyCredential(env: Pick<Env, 'store' | 'now'>, raw: string): Promise<Verification> {
  const number = raw.trim().toUpperCase().replace(/[‐‑–—ー－]/g, '-');
  if (!/^[A-Z]{2,4}-[2-9A-HJ-NP-Z]{5}-[2-9A-HJ-NP-Z]{5}$/.test(number)) return { status: 'not_found' };
  const c = await env.store.credentialByNumber(number);
  if (!c) return { status: 'not_found' };
  // 日付は日本時間で示す。
  const day = (ms: number) => new Date(ms + 9 * 3_600_000).toISOString().slice(0, 10);
  const status = c.revokedAt !== null ? 'revoked' : c.heldAt ? 'held' : c.expiresAt !== null && env.now() >= c.expiresAt ? 'expired' : 'valid';
  return { status, number, track: c.track, issuedOn: day(c.issuedAt), expiresOn: c.expiresAt === null ? null : day(c.expiresAt) };
}
