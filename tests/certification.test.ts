import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  issueCredential, publicResult, readQuestion, saveAnswer, startAttempt, submitAttempt, verifyCredential, type Env, type Policy, type Track,
} from '../supabase/functions/_shared/certification';
import { DEMO_POLICIES, DEMO_QUESTIONS, demoStore } from '../src/certification/demoServer';
import { showCertificationPreview } from '../src/certification/preview';

function setup(over: Partial<Policy> = {}, questions = DEMO_QUESTIONS) {
  const policies = { kentei: { ...DEMO_POLICIES.kentei, ...over }, manager: { ...DEMO_POLICIES.manager, ...over } };
  const store = demoStore(policies, questions);
  const clock = { t: Date.UTC(2026, 11, 26, 3) };
  let seed = 7; let n = 0;
  const env: Env = { store, now: () => clock.t, random: () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }, newId: () => `a${++n}` };
  for (const c of ['me', 'x', 'other']) for (const t of ['kentei', 'manager'] as const) store.entitlements.set(`${c}/${t}`, { id: `e-${c}-${t}`, candidateId: c, track: t, maxAttempts: 2, expiresAt: clock.t + 30 * 86_400_000 });
  return { env, store, clock };
}
/** wrong に入れた分野の問題を、わざと間違える。 */
async function take(env: Env, who: string, track: Track, wrong: Record<string, number> = {}, critical = false) {
  const a = await startAttempt(env, who, track);
  const miss = { ...wrong };
  for (const [i, item] of a.items.entries()) {
    const q = (await env.store.question(item.questionId, item.version))!;
    const right = item.order.indexOf(q.answer);
    const bad = q.critical ? critical : (miss[q.field] ?? 0) > 0;
    if (bad && !q.critical) miss[q.field] -= 1;
    await saveAnswer(env, a.id, who, i, bad ? (right + 1) % 4 : right);
  }
  return a;
}
const code = (c: string) => (e: unknown) => (e as { code?: string }).code === c;

test('本番のホストでは出さない', () => {
  assert.equal(showCertificationPreview('yogai.net', '?entry=certification'), false);
  assert.equal(showCertificationPreview('stupendous-capybara-4ddef2.netlify.app', '?entry=certification'), false);
  assert.equal(showCertificationPreview('deploy-preview-9--x.netlify.app', '?entry=certification'), true);
});

test('受験者に返す問題に、正答も問題のIDも入れない', async () => {
  const { env } = setup();
  const a = await startAttempt(env, 'me', 'kentei');
  assert.deepEqual(Object.keys(await readQuestion(env, a.id, 'me', 0)).sort(), ['choices', 'number', 'picked', 'text', 'total']);
});

test('承認前の制度と、承認前の問題では始められない', async () => {
  await assert.rejects(startAttempt(setup({ status: 'draft' }).env, 'me', 'kentei'), code('not_open'));
  const one = DEMO_QUESTIONS.map((q) => (q.field === '安全' ? { ...q, approved: false } : q));
  await assert.rejects(startAttempt(setup({}, one).env, 'me', 'kentei'), code('not_enough_questions'));
});

test('分野ごとの数どおりに出し、全問正解なら合格', async () => {
  const { env } = setup();
  const a = await take(env, 'me', 'kentei');
  const r = await submitAttempt(env, a.id, 'me');
  assert.deepEqual(Object.fromEntries(Object.entries(r.byField).map(([k, v]) => [k, v.total])), DEMO_POLICIES.kentei.blueprint);
  assert.ok(r.passed && r.correct === 8);
});

test('合格点ちょうどは合格、1問足りなければ不合格', async () => {
  const x = setup(); const a = await take(x.env, 'me', 'kentei', { 分野A: 2 });
  assert.equal((await submitAttempt(x.env, a.id, 'me')).passed, true);
  const y = setup(); const b = await take(y.env, 'me', 'kentei', { 分野A: 3 });
  assert.equal((await submitAttempt(y.env, b.id, 'me')).passed, false);
});

test('全体が合格点でも、安全の問題が足りなければ不合格', async () => {
  const { env } = setup();
  const a = await take(env, 'me', 'kentei', { 安全: 2 });
  const r = await submitAttempt(env, a.id, 'me');
  assert.equal(r.correct, 6);
  assert.equal(r.passed, false);
});

test('途中でやめても、同じ問題・同じ答え・同じ終わりの時刻で再開する', async () => {
  const { env, clock } = setup();
  const a = await startAttempt(env, 'me', 'kentei');
  await saveAnswer(env, a.id, 'me', 2, 1);
  clock.t += 60_000;
  const b = await startAttempt(env, 'me', 'kentei');
  assert.equal(b.id, a.id);
  assert.equal(b.endsAt, a.endsAt);
  assert.equal((await readQuestion(env, b.id, 'me', 2)).picked, 1);
});

test('時間が過ぎたら答えを変えられず、そこまでの答えで採点する', async () => {
  const { env, clock } = setup();
  const a = await take(env, 'me', 'kentei');
  clock.t = a.endsAt;
  await assert.rejects(saveAnswer(env, a.id, 'me', 0, 0), code('closed'));
  await assert.rejects(readQuestion(env, a.id, 'me', 0), code('closed'));
  clock.t += 3_600_000;
  assert.equal((await submitAttempt(env, a.id, 'me')).correct, 8);
  assert.equal((await env.store.attempt(a.id))!.submittedAt, a.endsAt);
});

test('提出したあとに答えを変えても、点数は変わらない', async () => {
  const { env } = setup();
  const a = await take(env, 'me', 'kentei', { 分野A: 1 });
  const r = await submitAttempt(env, a.id, 'me');
  await assert.rejects(saveAnswer(env, a.id, 'me', 0, 0), code('closed'));
  assert.deepEqual(await submitAttempt(env, a.id, 'me'), r);
});

test('他人の受験は、読むことも、答えることも、提出も、認定もできない', async () => {
  const { env } = setup();
  const a = await take(env, 'me', 'kentei');
  for (const f of [() => readQuestion(env, a.id, 'other', 0), () => saveAnswer(env, a.id, 'other', 0, 0), () => submitAttempt(env, a.id, 'other'), () => issueCredential(env, a.id, 'other')]) {
    await assert.rejects(f(), code('not_found'));
  }
});

test('おかしな選択肢は受け取らない', async () => {
  const { env } = setup();
  const a = await startAttempt(env, 'me', 'kentei');
  for (const v of [-1, 4, 1.5, Number.NaN]) await assert.rejects(saveAnswer(env, a.id, 'me', 0, v), code('bad_choice'));
});

test('受け直しは決めた日数のあと。前に出た問題は後回しにする', async () => {
  const { env, clock } = setup({ retakeAfterDays: 7 });
  const a = await take(env, 'me', 'kentei', { 分野A: 3 });
  await submitAttempt(env, a.id, 'me');
  await assert.rejects(startAttempt(env, 'me', 'kentei'), code('too_soon'));
  clock.t += 7 * 86_400_000;
  const b = await startAttempt(env, 'me', 'kentei');
  const old = new Set(a.items.map((i) => i.questionId));
  assert.equal(b.items.filter((i) => old.has(i.questionId)).length, 0);
});

test('不合格では認定番号が出ない。2回押しても番号は1つ', async () => {
  const { env } = setup();
  const bad = await take(env, 'x', 'kentei', { 安全: 2 });
  await submitAttempt(env, bad.id, 'x');
  await assert.rejects(issueCredential(env, bad.id, 'x'), code('not_passed'));
  const a = await take(env, 'me', 'kentei');
  await assert.rejects(issueCredential(env, a.id, 'me'), code('not_passed'));
  await submitAttempt(env, a.id, 'me');
  const c = await issueCredential(env, a.id, 'me');
  assert.equal((await issueCredential(env, a.id, 'me')).number, c.number);
  assert.match(c.number, /^BK-/);
});

test('呼吸マネージャーは、審査が合格になるまで認定しない', async () => {
  const { env, store } = setup();
  const a = await take(env, 'me', 'manager');
  await submitAttempt(env, a.id, 'me');
  await assert.rejects(issueCredential(env, a.id, 'me'), code('waiting_review'));
  store.reviews.set(a.id, { attemptId: a.id, decision: 'rejected', reviewerId: 'r', at: 0 });
  await assert.rejects(issueCredential(env, a.id, 'me'), code('waiting_review'));
  store.reviews.set(a.id, { attemptId: a.id, decision: 'approved', reviewerId: 'r', at: 0 });
  assert.match((await issueCredential(env, a.id, 'me')).number, /^BM-/);
});

test('番号の確認は、名前も受験者の番号も点数も返さない。期限切れと取り消しが分かる', async () => {
  const { env, store, clock } = setup({ needsReview: false, validMonths: 24 });
  const a = await take(env, 'me', 'manager');
  await submitAttempt(env, a.id, 'me');
  const c = await issueCredential(env, a.id, 'me');
  const v = await verifyCredential(env, ` ${c.number.toLowerCase()} `);
  assert.deepEqual(v, { status: 'valid', track: 'manager', issuedOn: '2026-12-26', expiresOn: '2028-12-26' });
  clock.t = c.expiresAt!;
  assert.equal((await verifyCredential(env, c.number)).status, 'expired');
  store.credentials.get(c.number)!.revokedAt = clock.t;
  assert.equal((await verifyCredential(env, c.number)).status, 'revoked');
  assert.deepEqual(await verifyCredential(env, 'BM-22222-22222'), { status: 'not_found' });
  assert.deepEqual(await verifyCredential(env, "' or 1=1"), { status: 'not_found' });
});

test('見本の問題は足し算だけ。呼吸の試験の問題をリポジトリに置かない', () => {
  for (const q of DEMO_QUESTIONS) assert.match(q.text, /^見本の問題：\d+ ＋ \d+ は、いくつですか。$/);
  for (const q of DEMO_QUESTIONS) assert.equal(new Set(q.choices).size, 4);
});

test('まだ本番のDBと配備には入れていない', () => {
  assert.equal(readdirSync('supabase/migrations').some((f) => readFileSync(`supabase/migrations/${f}`, 'utf8').includes('cert_attempts')), false);
  assert.equal(readdirSync('supabase/functions').some((f) => f.startsWith('cert')), false);
});

test('救急・中止の必須問題を間違えたら、ほかが全問正解でも不合格', async () => {
  const { env } = setup();
  const a = await take(env, 'me', 'kentei', {}, true);
  const r = await submitAttempt(env, a.id, 'me');
  assert.equal(r.correct, 7);
  assert.equal(r.passed, false);
  assert.equal(publicResult(r).safetyReview, true);
  for (let i = 0; i < 20; i += 1) {
    const s = setup(); for (let k = 0; k < i; k += 1) s.env.random();
    const b = await startAttempt(s.env, 'me', 'kentei');
    assert.equal(b.items.filter((x) => DEMO_QUESTIONS.find((q) => q.id === x.questionId)!.critical).length, DEMO_POLICIES.kentei.criticalCount);
  }
});

test('受験権が無い、期限切れ、回数切れでは始められない。途中の受験は続けられる', async () => {
  const { env, store, clock } = setup();
  await assert.rejects(startAttempt(env, 'nobody', 'kentei'), code('no_entitlement'));
  const a = await startAttempt(env, 'me', 'kentei');
  store.entitlements.get('me/kentei')!.expiresAt = clock.t;
  assert.equal((await startAttempt(env, 'me', 'kentei')).id, a.id);
  await submitAttempt(env, a.id, 'me');
  await assert.rejects(startAttempt(env, 'me', 'kentei'), code('no_entitlement'));
  store.entitlements.get('me/kentei')!.expiresAt = clock.t + 1000;
  const b = await startAttempt(env, 'me', 'kentei');
  await submitAttempt(env, b.id, 'me');
  await assert.rejects(startAttempt(env, 'me', 'kentei'), code('no_attempts_left'));
});

test('同時に2回押しても受験は1つ。同時の提出でも結果は1つ', async () => {
  const { env } = setup();
  const [a, b] = await Promise.all([startAttempt(env, 'me', 'kentei'), startAttempt(env, 'me', 'kentei')]);
  assert.equal(a.id, b.id);
  assert.equal((await env.store.attempts('me', 'kentei')).length, 1);
  const [r, s] = await Promise.all([submitAttempt(env, a.id, 'me'), submitAttempt(env, a.id, 'me')]);
  assert.deepEqual(r, s);
});

test('古い画面からの上書きを受け取らない', async () => {
  const { env } = setup();
  const a = await startAttempt(env, 'me', 'kentei');
  const r = await Promise.allSettled([saveAnswer(env, a.id, 'me', 0, 1), saveAnswer(env, a.id, 'me', 1, 1)]);
  const failed = r.filter((x) => x.status === 'rejected');
  assert.ok(failed.every((x) => code('conflict')((x as PromiseRejectedResult).reason)));
  const saved = (await env.store.attempt(a.id))!.items.filter((i) => i.picked !== null).length;
  assert.equal(saved, 2 - failed.length);
});

test('問題が少ない分野の正解数は、そのまま見せない', () => {
  const base = { correct: 6, total: 8, safetyCorrect: 3, criticalOk: true, passed: true };
  const one = publicResult({ ...base, byField: { A: { correct: 3, total: 3 }, B: { correct: 0, total: 1 }, C: { correct: 3, total: 4 } } });
  assert.deepEqual(one.groups, []);
  const two = publicResult({ ...base, byField: { A: { correct: 3, total: 4 }, B: { correct: 1, total: 2 }, C: { correct: 2, total: 2 } } });
  assert.deepEqual(two.groups, [{ name: 'A', correct: 3, total: 4 }, { name: 'その他', correct: 3, total: 4 }]);
});
