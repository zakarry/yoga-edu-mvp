import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, submitAttempt } from '../supabase/functions/_shared/certification';
import {
  STATUSES, beginSubmission, correctSheet, decide, fileAppeal, nextRecognition, publicStanding, scoreSubmission, standing, submitVideo, videoDue,
  type Facts, type PracticalEnv,
} from '../supabase/functions/_shared/practical';
import { DEMO_ACTIVITY, DEMO_RUBRIC, demoPractical } from '../src/certification/demoPractical';
import { demoEnv, demoStore } from '../src/certification/demoServer';

const DAY = 86_400_000;
const code = (c: string) => (e: unknown) => (e as { code?: string }).code === c;
const FULL = Object.fromEntries(DEMO_RUBRIC.items.map((i) => [i.key, i.max]));
const sheet = (over: Partial<typeof FULL> = {}, safetyErrors: string[] = []) => ({ scores: { ...FULL, ...over } as Record<string, number>, phraseSaid: true, safetyErrors, improve: ['声を少し大きく'] });

async function setup(written = true) {
  const certs = demoStore();
  const practical = demoPractical();
  const clock = { t: Date.UTC(2027, 4, 1) };
  let n = 0;
  const env: PracticalEnv = { ...demoEnv(certs), practical, now: () => clock.t, newId: () => `p${++n}` };
  if (written) {
    // 筆記の合格の記録だけを置く。
    await certs.saveAttempt({ id: 'w', candidateId: 'me', track: 'manager', policyVersion: 'demo-1', entitlementId: 'e', revision: 1, startedAt: 0, endsAt: 1, submittedAt: 1, items: [], voided: null, history: [], result: { correct: 60, total: 60, safetyCorrect: 15, overallOk: true, safetyOk: true, criticalOk: true, passed: true, byField: {} } }, null);
  }
  let v = 0;
  const send = async () => { const s = await beginSubmission(env, 'me', 'manager'); await submitVideo(env, s.id, 'me', { path: `x/${s.id}`, sha256: `h${++v}`, seconds: 400, consent: true }); return s; };
  return { env, practical, clock, send };
}

test('配点は100点、合格は80点（仮設定）', () => {
  assert.equal(DEMO_RUBRIC.items.reduce((n, i) => n + i.max, 0), 100);
  assert.deepEqual([DEMO_RUBRIC.pass, DEMO_RUBRIC.appealDays, DEMO_RUBRIC.freeResubmissions, DEMO_RUBRIC.minSeconds, DEMO_RUBRIC.maxSeconds], [80, 14, 1, 300, 480]);
});

test('筆記に合格していない人は出せない', async () => {
  const { env } = await setup(false);
  await assert.rejects(beginSubmission(env, 'me', 'manager'), code('needs_written'));
  await assert.rejects(submitAttempt(env, 'none', 'me'), code('not_found'));
});

test('同意・長さ・言葉の期限・使い回しを確かめる。他人の提出には送れない', async () => {
  const { env, clock } = await setup();
  const s = await beginSubmission(env, 'me', 'manager');
  assert.equal((await beginSubmission(env, 'me', 'manager')).id, s.id, '押し直しても言葉は変わらない');
  const v = { path: 'x', sha256: 'h', seconds: 400, consent: true };
  await assert.rejects(submitVideo(env, s.id, 'other', v), code('not_found'));
  await assert.rejects(submitVideo(env, s.id, 'me', { ...v, consent: false }), code('needs_consent'));
  await assert.rejects(submitVideo(env, s.id, 'me', { ...v, seconds: 299 }), code('bad_length'));
  await assert.rejects(submitVideo(env, s.id, 'me', { ...v, seconds: 481 }), code('bad_length'));
  clock.t += 7 * DAY;
  await assert.rejects(submitVideo(env, s.id, 'me', v), code('phrase_expired'));
  const t = await beginSubmission(env, 'me', 'manager');
  await submitVideo(env, t.id, 'me', v);
  await scoreSubmission(env, t.id, 'reviewer-1', sheet({}, ['治ると言った']));
  await decide(env, t.id, 'fed');
  const u = await beginSubmission(env, 'me', 'manager');
  await assert.rejects(submitVideo(env, u.id, 'me', v), code('reused_video'));
});

test('80点は合格、79点は再提出。100点でも、重大な安全の誤りがあれば再提出', async () => {
  for (const [input, outcome, total] of [[sheet({ breath: 0 }), 'passed', 80], [sheet({ breath: 0, meditation: 4 }), 'resubmit', 79], [sheet({}, ['苦しさを我慢させた']), 'resubmit', 100], [{ ...sheet(), phraseSaid: false }, 'resubmit', 100]] as const) {
    const { env, send } = await setup();
    const s = await send();
    await scoreSubmission(env, s.id, 'reviewer-1', { ...input, safetyErrors: [...input.safetyErrors] });
    const d = await decide(env, s.id, 'fed');
    assert.deepEqual([d.outcome, d.total], [outcome, total]);
  }
});

test('審査員でない人、本人、教えた人は採点できない。点数の範囲と、直すところも確かめる', async () => {
  const { env, practical, send } = await setup();
  const s = await send();
  practical.conflicts.add('reviewer-2/me');
  for (const r of ['someone', 'me', 'reviewer-2']) await assert.rejects(scoreSubmission(env, s.id, r, sheet()), code('not_allowed'), r);
  await assert.rejects(scoreSubmission(env, s.id, 'reviewer-1', sheet({ safety: 26 })), code('bad_scores'));
  await assert.rejects(scoreSubmission(env, s.id, 'reviewer-1', { ...sheet(), scores: { safety: 25 } }), code('bad_scores'));
  await assert.rejects(scoreSubmission(env, s.id, 'reviewer-1', { ...sheet({ safety: 0 }), improve: [' '] }), code('needs_reason'));
});

test('採点を直した記録が残る。結果が決まったあとは直せない', async () => {
  const { env, practical, send } = await setup();
  const s = await send();
  const first = await scoreSubmission(env, s.id, 'reviewer-1', sheet({ breath: 0, meditation: 0 }));
  await assert.rejects(correctSheet(env, first, 'reviewer-1', '', sheet()), code('needs_reason'));
  const fixed = await correctSheet(env, first, 'reviewer-1', '入力の誤り', sheet({ breath: 10 }));
  assert.equal(fixed.history[0].scores.breath, 0);
  assert.equal((await practical.sheets(s.id)).length, 1);
  assert.equal((await decide(env, s.id, 'fed')).total, 90);
  await assert.rejects(correctSheet(env, fixed, 'reviewer-1', '直す', sheet()), code('decided'));
});

test('再提出は1回無料。2回目からは支払いのあと', async () => {
  const { env, practical, send } = await setup();
  for (let i = 0; i < 2; i += 1) { const s = await send(); await scoreSubmission(env, s.id, 'reviewer-1', sheet({ safety: 0 })); await decide(env, s.id, 'fed'); }
  await assert.rejects(beginSubmission(env, 'me', 'manager'), code('pay_first'));
  practical.paid.set('me', 1);
  assert.equal((await send()).number, 3);
  await assert.rejects(beginSubmission(env, 'me', 'manager'), code('in_review'));
});

test('異議は14日以内に1回。最初と違う審査員が見て、結果が変わることがある', async () => {
  const { env, clock, send } = await setup();
  const s = await send();
  await scoreSubmission(env, s.id, 'reviewer-1', sheet({ safety: 0 }));
  await decide(env, s.id, 'fed');
  await assert.rejects(fileAppeal(env, s.id, 'other', '理由'), code('not_found'));
  await fileAppeal(env, s.id, 'me', '安全の確認は、はじめの1分で行っています');
  await assert.rejects(fileAppeal(env, s.id, 'me', 'もう一度'), code('decided'));
  await assert.rejects(scoreSubmission(env, s.id, 'reviewer-1', sheet()), code('not_allowed'));
  await scoreSubmission(env, s.id, 'reviewer-3', sheet());
  assert.equal((await decide(env, s.id, 'fed')).outcome, 'passed');
  const y = await setup();
  const t = await y.send();
  await scoreSubmission(y.env, t.id, 'reviewer-1', sheet({ safety: 0 })); await decide(y.env, t.id, 'fed');
  y.clock.t += 14 * DAY;
  await assert.rejects(fileAppeal(y.env, t.id, 'me', '理由'), code('too_late'));
  assert.ok(clock.t);
});

test('動画は結果から90日で消す。異議の確認中は消さない', async () => {
  const { env, practical, clock, send } = await setup();
  const s = await send();
  const now = async () => (await practical.submission(s.id))!;
  assert.equal(videoDue(await now(), clock.t + 999 * DAY), false, '審査中');
  await scoreSubmission(env, s.id, 'reviewer-1', sheet({ safety: 0 })); await decide(env, s.id, 'fed');
  assert.equal(videoDue(await now(), clock.t + 90 * DAY - 1), false);
  assert.equal(videoDue(await now(), clock.t + 90 * DAY), true);
  await fileAppeal(env, s.id, 'me', '理由');
  assert.equal(videoDue(await now(), clock.t + 999 * DAY), false, '異議の確認中');
});

test('10の状態を、記録だけから区別する。退会で活動は止まり、合格は残る。再入会で再開する', async () => {
  const { env, practical, clock, send } = await setup();
  const member = { state: 'active' as const, paidMonths: 3, paidThrough: Number.MAX_SAFE_INTEGER };
  const gone = { state: 'ended' as const, paidMonths: 3, paidThrough: null };
  const facts = async (over: Partial<Facts> = {}): Promise<Facts> => ({ writtenPassed: true, needsPractical: true, submissions: await practical.submissions('me', 'manager'), activity: DEMO_ACTIVITY, recognition: null, educationDone: false, membership: member, revoked: null, ...over });
  const seen = new Set<string>();
  const is = (f: Facts, status: string, active = false, passed = true) => { const s = standing(f, clock.t); seen.add(s.status); assert.deepEqual([s.status, s.active, s.passed], [status, active, passed]); return s; };

  is(await facts({ writtenPassed: false }), '未取得', false, false);
  is(await facts(), '筆記合格', false, false);
  const s = await send();
  is(await facts(), '実技審査中', false, false);
  await scoreSubmission(env, s.id, 'reviewer-1', sheet({ safety: 0 })); await decide(env, s.id, 'fed');
  is(await facts(), '再提出待ち', false, false);
  const t = await send();
  await scoreSubmission(env, t.id, 'reviewer-1', sheet()); await decide(env, t.id, 'fed');
  is(await facts({ membership: gone }), '合格');
  assert.equal(nextRecognition(await facts({ membership: gone }), clock.t, addMonths), null);
  const recognition = nextRecognition(await facts(), clock.t, addMonths)!;
  assert.equal(new Date(recognition.until).toISOString().slice(0, 10), '2029-05-01');
  is(await facts({ recognition }), '認定有効', true);
  const stopped = is(await facts({ recognition, membership: gone }), '認定停止');
  assert.deepEqual(publicStanding(stopped), { passed: true, activity: '今は活動の認定がありません' });
  is(await facts({ recognition }), '認定有効', true);
  clock.t = recognition.until - 60 * DAY;
  is(await facts({ recognition }), '更新待ち', true);
  assert.equal(nextRecognition(await facts({ recognition }), clock.t, addMonths), null, '継続教育がまだ');
  const renewed = nextRecognition(await facts({ recognition, educationDone: true }), clock.t, addMonths)!;
  assert.equal(new Date(renewed.until).toISOString().slice(0, 10), '2031-05-01', '早く更新しても残りは減らない');
  clock.t = recognition.until;
  is(await facts({ recognition }), '期限切れ');
  is(await facts({ recognition, revoked: { at: 0, reason: '重大な違反' } }), '認定取消し', false, false);
  assert.deepEqual([...seen].sort(), [...STATUSES].sort());
  // 呼吸検定は、会員でなくても合格がずっと残る。
  assert.equal(standing({ ...(await facts({ membership: gone })), needsPractical: false, activity: null }, clock.t + 9999 * DAY).status, '合格');
});
