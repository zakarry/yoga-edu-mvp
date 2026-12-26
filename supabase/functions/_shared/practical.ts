import type { Env as CertEnv, Track } from './certification.ts';
import { hasPassed } from './certification.ts';
import type { Membership } from './orders.ts';

/*
  2026-12-26: 実技の審査と、資格の状態（試作）。まだどこからも呼んでいない（配備していない）。

  守ること
  - 「合格した事実」と「今、活動できる認定」を分ける。退会しても合格した事実は消えない。
  - 状態は記録から毎回計算する。状態そのものを保存しないので、退会・再入会で食い違わない。
  - 点数が高くても、重大な安全上の誤りがあれば再提出にする。
  - 採点は人が行い、最終の認定は連盟が行う。AIの下書きを足しても、点数や合否には使わない。
  - 採点を直したら、前の点数と理由を消さずに残す。
*/

export interface RubricItem { key: string; label: string; max: number }
export interface Rubric { version: string; items: RubricItem[]; pass: number; minSeconds: number; maxSeconds: number; freeResubmissions: number; appealDays: number; keepVideoDays: number; phraseDays: number }

/** 受験者が出した動画1本。動画そのものは非公開の置き場に置き、ここには場所と照合用の値だけを持つ。 */
export interface Submission {
  id: string; candidateId: string; track: Track; number: number;
  /** 動画の最初に読み上げてもらう言葉。前に撮った動画の使い回しを防ぐ。 */
  phrase: string; phraseUntil: number;
  video: { path: string; sha256: string; seconds: number; consentAt: number; submittedAt: number } | null;
  decision: Decision | null;
  /** 動画を消す日。異議の審査中は延ばす。 */
  deleteVideoAfter: number | null;
}
export interface Decision { outcome: 'passed' | 'resubmit'; total: number; sheetId: string; at: number; by: string; safetyErrors: string[]; improve: string[] }
export interface Sheet {
  id: string; submissionId: string; reviewerId: string; kind: 'first' | 'appeal';
  scores: Record<string, number>; phraseSaid: boolean; safetyErrors: string[]; improve: string[];
  at: number; history: { at: number; by: string; reason: string; scores: Record<string, number>; safetyErrors: string[] }[];
}
export interface Appeal { submissionId: string; at: number; reason: string; closedAt: number | null }

export interface PracticalStore {
  rubric(track: Track): Promise<Rubric>;
  submissions(candidateId: string, track: Track): Promise<Submission[]>;
  submission(id: string): Promise<Submission | null>;
  submissionByHash(sha256: string): Promise<Submission | null>;
  saveSubmission(s: Submission): Promise<void>;
  /** 支払いの済んだ「実技の再提出」の数。 */
  paidResubmissions(candidateId: string, track: Track): Promise<number>;
  sheets(submissionId: string): Promise<Sheet[]>;
  saveSheet(s: Sheet): Promise<void>;
  appeal(submissionId: string): Promise<Appeal | null>;
  saveAppeal(a: Appeal): Promise<void>;
  /** 自分が教えた人・家族など、採点してはいけない組み合わせ。 */
  conflict(reviewerId: string, candidateId: string): Promise<boolean>;
  isReviewer(id: string): Promise<boolean>;
}
export interface PracticalEnv extends CertEnv { practical: PracticalStore }

export class PracticalError extends Error {
  constructor(readonly code: 'needs_written' | 'already_passed' | 'in_review' | 'pay_first' | 'not_found' | 'phrase_expired' | 'needs_consent' | 'bad_length' | 'reused_video' | 'not_allowed' | 'bad_scores' | 'decided' | 'not_decided' | 'too_late' | 'needs_reason', message: string) { super(message); }
}
const fail = (code: PracticalError['code'], message: string): never => { throw new PracticalError(code, message); };
const DAY = 86_400_000;
const WORDS = ['あさひ', 'すみれ', 'みずうみ', 'こもれび', 'つばめ', 'もみじ', 'しおさい', 'ひだまり', 'せせらぎ', 'わかば', 'ほしぞら', 'そよかぜ'];

const mine = async (env: PracticalEnv, id: string, candidateId: string): Promise<Submission> => {
  const s = await env.practical.submission(id);
  return s && s.candidateId === candidateId ? s : fail('not_found', '提出の記録が見つかりません。');
};

/** 提出の準備。読み上げる言葉を渡す。 */
export async function beginSubmission(env: PracticalEnv, candidateId: string, track: Track): Promise<Submission> {
  if (!(await hasPassed(env.store, candidateId, track))) fail('needs_written', '先に、筆記の合格が必要です。');
  const rubric = await env.practical.rubric(track);
  const past = await env.practical.submissions(candidateId, track);
  if (past.some((s) => s.decision?.outcome === 'passed')) fail('already_passed', '実技は、もう合格しています。');
  if (past.some((s) => s.video && !s.decision)) fail('in_review', '前の動画を審査しています。');
  const open = past.find((s) => !s.video && env.now() < s.phraseUntil);
  if (open) return open;
  const sent = past.filter((s) => s.video).length;
  if (sent >= 1 + rubric.freeResubmissions + await env.practical.paidResubmissions(candidateId, track)) fail('pay_first', '無料の再提出は使い終わりました。再提出の申込をしてください。');
  const pick = () => WORDS[Math.floor(env.random() * WORDS.length)];
  const s: Submission = { id: env.newId(), candidateId, track, number: sent + 1, phrase: `${pick()}・${pick()}・${pick()}`, phraseUntil: env.now() + rubric.phraseDays * DAY, video: null, decision: null, deleteVideoAfter: null };
  await env.practical.saveSubmission(s);
  return s;
}

export async function submitVideo(env: PracticalEnv, submissionId: string, candidateId: string, v: { path: string; sha256: string; seconds: number; consent: boolean }): Promise<void> {
  const s = await mine(env, submissionId, candidateId);
  if (s.video) return fail('in_review', 'この動画は、もう提出しています。');
  const rubric = await env.practical.rubric(s.track);
  if (!v.consent) fail('needs_consent', '動画の扱いについての同意が必要です。');
  if (env.now() >= s.phraseUntil) fail('phrase_expired', '読み上げる言葉の期限が切れました。新しい言葉で撮ってください。');
  if (v.seconds < rubric.minSeconds || v.seconds > rubric.maxSeconds) fail('bad_length', `動画は${rubric.minSeconds / 60}分から${rubric.maxSeconds / 60}分にしてください。`);
  if (await env.practical.submissionByHash(v.sha256)) fail('reused_video', '同じ動画が、前に提出されています。');
  await env.practical.saveSubmission({ ...s, video: { path: v.path, sha256: v.sha256, seconds: v.seconds, consentAt: env.now(), submittedAt: env.now() } });
}

function checkScores(rubric: Rubric, scores: Record<string, number>): void {
  const ok = Object.keys(scores).length === rubric.items.length && rubric.items.every((i) => Number.isInteger(scores[i.key]) && scores[i.key] >= 0 && scores[i.key] <= i.max);
  if (!ok) fail('bad_scores', 'すべての項目に、配点までの点数を入れてください。');
}
const total = (scores: Record<string, number>) => Object.values(scores).reduce((n, x) => n + x, 0);
/** 点数と安全から見た結果。言葉の読み上げが無い動画も再提出にする。 */
export function outcomeOf(rubric: Rubric, sheet: Pick<Sheet, 'scores' | 'safetyErrors' | 'phraseSaid'>): Decision['outcome'] {
  return sheet.safetyErrors.length === 0 && sheet.phraseSaid && total(sheet.scores) >= rubric.pass ? 'passed' : 'resubmit';
}

/** 採点を出す。異議があるときは、最初と違う審査員だけが出せる。 */
export async function scoreSubmission(env: PracticalEnv, submissionId: string, reviewerId: string, input: Pick<Sheet, 'scores' | 'phraseSaid' | 'safetyErrors' | 'improve'>): Promise<Sheet> {
  const s = (await env.practical.submission(submissionId)) ?? fail('not_found', '提出の記録が見つかりません。');
  if (!s.video) return fail('not_found', '動画がまだ提出されていません。');
  if (!(await env.practical.isReviewer(reviewerId)) || reviewerId === s.candidateId || await env.practical.conflict(reviewerId, s.candidateId)) fail('not_allowed', 'この人の採点はできません。');
  const appeal = await env.practical.appeal(submissionId);
  const before = await env.practical.sheets(submissionId);
  const kind = appeal && appeal.closedAt === null ? 'appeal' : 'first';
  if (kind === 'first' && s.decision) fail('decided', '結果が決まっています。');
  if (before.some((x) => x.kind === kind)) fail('decided', 'もう採点されています。直すときは「採点を直す」を使ってください。');
  if (kind === 'appeal' && before.some((x) => x.reviewerId === reviewerId)) fail('not_allowed', '異議の確認は、最初と違う審査員が行います。');
  const rubric = await env.practical.rubric(s.track);
  checkScores(rubric, input.scores);
  if (outcomeOf(rubric, input) === 'resubmit' && input.improve.every((x) => !x.trim())) fail('needs_reason', '直してほしいところを、1つ以上書いてください。');
  const sheet: Sheet = { ...input, id: env.newId(), submissionId, reviewerId, kind, at: env.now(), history: [] };
  await env.practical.saveSheet(sheet);
  return sheet;
}

/** 採点を直す。前の点数・直した人・理由を残す。結果が決まったあとは直せない。 */
export async function correctSheet(env: PracticalEnv, sheet: Sheet, by: string, reason: string, next: Pick<Sheet, 'scores' | 'safetyErrors'>): Promise<Sheet> {
  const s = (await env.practical.submission(sheet.submissionId))!;
  if (s.decision?.sheetId === sheet.id) fail('decided', '結果が決まっています。');
  if (!reason.trim()) fail('needs_reason', '直した理由を書いてください。');
  checkScores(await env.practical.rubric(s.track), next.scores);
  const saved: Sheet = { ...sheet, ...next, history: [...sheet.history, { at: env.now(), by, reason, scores: sheet.scores, safetyErrors: sheet.safetyErrors }] };
  await env.practical.saveSheet(saved);
  return saved;
}

/** 連盟が結果を決める。最後の採点を使う。ここで初めて本人に伝えてよい。 */
export async function decide(env: PracticalEnv, submissionId: string, approverId: string): Promise<Decision> {
  const s = (await env.practical.submission(submissionId)) ?? fail('not_found', '提出の記録が見つかりません。');
  const sheet = (await env.practical.sheets(submissionId)).slice(-1)[0] ?? fail('not_decided', '採点がまだ出ていません。');
  if (s.decision?.sheetId === sheet.id) return s.decision;
  const rubric = await env.practical.rubric(s.track);
  const decision: Decision = { outcome: outcomeOf(rubric, sheet), total: total(sheet.scores), sheetId: sheet.id, at: env.now(), by: approverId, safetyErrors: sheet.safetyErrors, improve: sheet.improve };
  await env.practical.saveSubmission({ ...s, decision, deleteVideoAfter: env.now() + rubric.keepVideoDays * DAY });
  const appeal = await env.practical.appeal(submissionId);
  if (appeal && appeal.closedAt === null) await env.practical.saveAppeal({ ...appeal, closedAt: env.now() });
  return decision;
}

/** 異議を申し立てる。結果から決めた日数のあいだに、1つの提出につき1回だけ。 */
export async function fileAppeal(env: PracticalEnv, submissionId: string, candidateId: string, reason: string): Promise<void> {
  const s = await mine(env, submissionId, candidateId);
  if (!s.decision || s.decision.outcome === 'passed') return fail('not_decided', '再提出の結果が出ているときだけ、申し立てられます。');
  if (await env.practical.appeal(submissionId)) fail('decided', 'この提出への申し立ては、もう受け付けています。');
  const rubric = await env.practical.rubric(s.track);
  if (env.now() >= s.decision.at + rubric.appealDays * DAY) fail('too_late', `申し立ては、結果から${rubric.appealDays}日のあいだです。`);
  if (!reason.trim()) fail('needs_reason', '理由を書いてください。');
  await env.practical.saveAppeal({ submissionId, at: env.now(), reason, closedAt: null });
  await env.practical.saveSubmission({ ...s, deleteVideoAfter: null });
}

/** 消してよい動画か。審査中と、異議の確認中は消さない。 */
export const videoDue = (s: Submission, now: number) => s.video !== null && s.deleteVideoAfter !== null && now >= s.deleteVideoAfter;

// ───────── 資格の状態 ─────────

export const STATUSES = ['未取得', '筆記合格', '実技審査中', '再提出待ち', '合格', '認定有効', '認定停止', '更新待ち', '期限切れ', '認定取消し'] as const;
export type Status = typeof STATUSES[number];

/** 活動の認定の決まり。資格ごとに変えられる。null は、活動の認定が無い資格（合格がそのまま残る）。 */
export interface ActivityRule { needsMembership: boolean; validMonths: number; noticeDays: number; educationRequired: boolean }
export interface Facts {
  writtenPassed: boolean;
  needsPractical: boolean;
  submissions: Submission[];
  activity: ActivityRule | null;
  /** 活動の認定を始めた記録。until は次の更新の日。 */
  recognition: { startedAt: number; until: number } | null;
  /** 今の期間に、必要な継続教育を終えたか。 */
  educationDone: boolean;
  membership: Membership;
  revoked: { at: number; reason: string } | null;
}
export interface Standing {
  status: Status;
  /** 合格した事実。退会・期限切れ・停止では消えない。 */
  passed: boolean;
  /** 今、呼吸マネージャーとして活動でき、先生検索に資格を載せられるか。 */
  active: boolean;
  next: string;
}

/** 記録から、今の状態を計算する。 */
export function standing(f: Facts, now: number): Standing {
  const at = (status: Status, next: string, passed = true): Standing => ({ status, passed, active: status === '認定有効' || status === '更新待ち', next });
  const practicalPassed = f.submissions.some((s) => s.decision?.outcome === 'passed');
  if (f.revoked) return at('認定取消し', '連盟にお問い合わせください。', false);
  if (!f.writtenPassed) return at('未取得', '筆記試験を受けてください。', false);
  if (f.needsPractical && !practicalPassed) {
    const last = [...f.submissions].sort((a, b) => b.number - a.number).find((s) => s.video);
    if (last && !last.decision) return at('実技審査中', '結果をお待ちください。', false);
    if (last) return at('再提出待ち', '直すところを確かめて、もう一度動画を出してください。', false);
    return at('筆記合格', '実技の動画を提出してください。', false);
  }
  if (!f.activity) return at('合格', '合格は、これからも残ります。');
  const member = !f.activity.needsMembership || (f.membership.state === 'active' && f.membership.paidThrough !== null && now < f.membership.paidThrough);
  if (!f.recognition) return at('合格', member ? '活動の認定を始められます。' : '活動の認定には、正会員の資格が必要です。');
  if (now >= f.recognition.until) return at('期限切れ', '更新の手続きをすると、もう一度活動できます。');
  if (!member) return at('認定停止', '正会員に戻ると、期限までの認定を再開できます。');
  if (now >= f.recognition.until - f.activity.noticeDays * DAY) return at('更新待ち', f.activity.educationRequired && !f.educationDone ? '継続教育を終えると、更新できます。' : '更新の手続きができます。');
  return at('認定有効', '活動できます。');
}

/** 活動の認定を始める、または更新する日を計算する。条件がそろわなければ null。 */
export function nextRecognition(f: Facts, now: number, addMonths: (ms: number, months: number) => number): Facts['recognition'] {
  const s = standing(f, now);
  if (!f.activity || !s.passed) return null;
  const member = !f.activity.needsMembership || (f.membership.state === 'active' && f.membership.paidThrough !== null && now < f.membership.paidThrough);
  if (!member) return null;
  if (!f.recognition) return { startedAt: now, until: addMonths(now, f.activity.validMonths) };
  if (s.status !== '更新待ち' && s.status !== '期限切れ') return null;
  if (f.activity.educationRequired && !f.educationDone) return null;
  // 期限の前に更新しても、残りの日数は減らない。
  return { startedAt: f.recognition.startedAt, until: addMonths(Math.max(now, f.recognition.until), f.activity.validMonths) };
}

/** だれでも見られる確認ページに出す内容。止まった理由（退会など）は出さない。 */
export function publicStanding(s: Standing): { passed: boolean; activity: '活動できます' | '今は活動の認定がありません' } {
  return { passed: s.passed, activity: s.active ? '活動できます' : '今は活動の認定がありません' };
}
