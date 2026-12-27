import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import {
  CRITICAL_TOPICS, issueCredential, pickQuestions, publicResult, regradeQuestion, voidAttempt, readQuestion, saveAnswer, startAttempt, submitAttempt, verifyCredential, type Env, type Policy, type Question, type Result, type Track,
} from '../supabase/functions/_shared/certification';
import { DEMO_POLICIES, DEMO_QUALIFICATIONS, DEMO_QUESTIONS, demoStore } from '../src/certification/demoServer';
import { showCertificationPreview } from '../src/certification/preview';

/** 合否の決まりを確かめる試験では、数の小さい制度を使う。仮設定の数字は別の試験で確かめる。 */
const SMALL = { minutes: 5, blueprint: { 分野A: 3, 分野B: 2, 安全: 3 }, passRate: 0.7, safety: { field: '安全', min: 2 }, criticalCount: 1, criticalAlways: null, retakeAfterHours: 0 };
const TOPICS = Object.keys(CRITICAL_TOPICS) as (keyof typeof CRITICAL_TOPICS)[];
const SMALL_QUESTIONS: Question[] = ['kentei', 'manager'].flatMap((track) => Object.keys(SMALL.blueprint).flatMap((field, f) => Array.from({ length: 10 }, (_, n): Question => (
  { id: `${track}-${f}-${n}`, version: 1, track, field, text: `${n}`, choices: ['0', '1', '2', '3'], answer: 0, critical: field === '安全' && n < 5 ? TOPICS[n] : null, approved: true }
))));
function setup(over: Partial<Policy> = {}, questions = SMALL_QUESTIONS, qualifications = { ...DEMO_QUALIFICATIONS, manager: { ...DEMO_QUALIFICATIONS.manager, requires: [] as string[] } }) {
  const store = demoStore(Object.values(DEMO_POLICIES).map((p) => ({ ...p, ...SMALL, ...over })), questions, qualifications);
  const clock = { t: Date.UTC(2026, 11, 26, 3) };
  let seed = 7; let n = 0;
  const env: Env = { store, now: () => clock.t, random: () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }, newId: () => `a${++n}` };
  for (const c of ['me', 'x', 'other']) for (const t of ['kentei', 'manager']) store.rights.set(`${c}/${t}`, { id: `e-${c}-${t}`, candidateId: c, track: t, maxAttempts: 2, expiresAt: clock.t + 30 * 86_400_000, revokedAt: null, orderId: null });
  return { env, store, clock };
}
/** wrong に入れた分野の問題を、わざと間違える。 */
async function take(env: Env, who: string, track: Track, wrong: Record<string, number> = {}, critical = false) {
  const a = await startAttempt(env, who, track);
  const miss = { ...wrong };
  for (const [i, item] of a.items.entries()) {
    const q = (await env.store.question(item.questionId, item.version))!;
    const right = item.order.indexOf(q.answer);
    const bad = item.must ? critical : (miss[q.field] ?? 0) > 0;
    if (bad && !item.must) miss[q.field] -= 1;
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
  const one = SMALL_QUESTIONS.map((q) => (q.field === '安全' ? { ...q, approved: false } : q));
  await assert.rejects(startAttempt(setup({}, one).env, 'me', 'kentei'), code('not_enough_questions'));
});

test('分野ごとの数どおりに出し、全問正解なら合格', async () => {
  const { env } = setup();
  const a = await take(env, 'me', 'kentei');
  const r = await submitAttempt(env, a.id, 'me');
  assert.deepEqual(Object.fromEntries(Object.entries(r.byField).map(([k, v]) => [k, v.total])), SMALL.blueprint);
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

test('受け直しは24時間のあと。前に出た問題は後回しにする', async () => {
  const { env, clock } = setup({ retakeAfterHours: 24 });
  const a = await take(env, 'me', 'kentei', { 分野A: 3 });
  await submitAttempt(env, a.id, 'me');
  await assert.rejects(startAttempt(env, 'me', 'kentei'), code('too_soon'));
  clock.t += 24 * 3_600_000 - 1;
  await assert.rejects(startAttempt(env, 'me', 'kentei'), code('too_soon'));
  clock.t += 1;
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
  assert.deepEqual(v, { status: 'valid', number: c.number, track: 'manager', issuedOn: '2026-12-26', expiresOn: '2028-12-26' });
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
  assert.doesNotMatch(readFileSync('supabase/config.toml', 'utf8'), /certification/);
});

test('救急・中止の必須問題を間違えたら、ほかが全問正解でも不合格', async () => {
  const { env } = setup();
  const a = await take(env, 'me', 'kentei', {}, true);
  const r = await submitAttempt(env, a.id, 'me');
  assert.equal(r.correct, 7);
  assert.equal(r.passed, false);
  assert.deepEqual([r.overallOk, r.safetyOk, r.criticalOk], [true, true, false]);
  assert.deepEqual(publicResult(r, DEMO_QUALIFICATIONS.kentei.study, 0.7).review.map((x) => x.field), ['安全']);
  for (let i = 0; i < 20; i += 1) {
    const s = setup(); for (let k = 0; k < i; k += 1) s.env.random();
    const b = await startAttempt(s.env, 'me', 'kentei');
    assert.equal(b.items.filter((x) => x.must).length, 1);
  }
});

test('受験権が無い、期限切れ、回数切れでは始められない。途中の受験は続けられる', async () => {
  const { env, store, clock } = setup();
  await assert.rejects(startAttempt(env, 'nobody', 'kentei'), code('no_entitlement'));
  const a = await startAttempt(env, 'me', 'kentei');
  store.rights.get('me/kentei')!.expiresAt = clock.t;
  assert.equal((await startAttempt(env, 'me', 'kentei')).id, a.id);
  await submitAttempt(env, a.id, 'me');
  await assert.rejects(startAttempt(env, 'me', 'kentei'), code('no_entitlement'));
  store.rights.get('me/kentei')!.expiresAt = clock.t + 1000;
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
  const base: Omit<Result, 'byField'> = { correct: 6, total: 8, safetyCorrect: 3, overallOk: true, safetyOk: true, criticalOk: true, passed: true };
  const one = publicResult({ ...base, byField: { A: { correct: 3, total: 3 }, B: { correct: 0, total: 1 }, C: { correct: 3, total: 4 } } });
  assert.deepEqual(one.groups, []);
  const two = publicResult({ ...base, byField: { A: { correct: 3, total: 4 }, B: { correct: 1, total: 2 }, C: { correct: 2, total: 2 } } });
  assert.deepEqual(two.groups, [{ name: 'A', correct: 3, total: 4 }, { name: 'その他', correct: 3, total: 4 }]);
});

test('仮設定の数字どおりに出題する。必須問題は領域が重ならない', async () => {
  const store = demoStore();
  const env: Env = { store, now: () => Date.UTC(2026, 11, 26), random: Math.random, newId: () => crypto.randomUUID() };
  for (const [track, total, safety, min, critical, minutes, pass] of [['kentei', 50, 10, 8, 3, 45, 40], ['manager', 60, 15, 13, 5, 60, 51]] as const) {
    const p = DEMO_POLICIES[track];
    assert.equal(Object.values(p.blueprint).reduce((n, x) => n + x, 0), total);
    assert.deepEqual([p.blueprint[p.safety.field], p.safety.min, p.criticalCount, p.minutes, Math.ceil(total * p.passRate - 1e-9)], [safety, min, critical, minutes, pass]);
    const who = `${track}-person`;
    if (track === 'manager') {
      store.rights.set('k', { id: 'k', candidateId: who, track: 'kentei', maxAttempts: 1, expiresAt: Infinity, revokedAt: null, orderId: null });
      await submitAttempt(env, (await take(env, who, 'kentei')).id, who);
    }
    store.rights.set(track, { id: track, candidateId: who, track, maxAttempts: 3, expiresAt: Infinity, revokedAt: null, orderId: null });
    const a = await startAttempt(env, who, track);
    assert.equal(a.items.length, total);
    const topics = a.items.filter((i) => i.must).flatMap((i) => DEMO_QUESTIONS.find((q) => q.id === i.questionId)!.critical ?? []);
    assert.equal(new Set(topics).size, critical);
    assert.equal(topics.length, critical);
  }
});

test('呼吸マネージャーは、呼吸検定に合格していなければ始められない', async () => {
  const { env } = setup({}, SMALL_QUESTIONS, DEMO_QUALIFICATIONS);
  await assert.rejects(startAttempt(env, 'me', 'manager'), code('needs_prerequisite'));
  await submitAttempt(env, (await take(env, 'me', 'kentei')).id, 'me');
  assert.ok(await startAttempt(env, 'me', 'manager'));
});

test('資格を足しても、コードを変えずに同じ流れで使える', async () => {
  const yoga = { track: 'yoga3', name: 'ヨガ検定3級（見本）', prefix: 'YK', certifier: '別の団体（見本）', examiner: '別の団体（見本）', requires: [], study: {} };
  const store = demoStore([{ ...DEMO_POLICIES.kentei, ...SMALL, track: 'yoga3' }], SMALL_QUESTIONS.filter((q) => q.track === 'kentei').map((q) => ({ ...q, track: 'yoga3' })), { yoga3: yoga });
  let n = 0;
  const env: Env = { store, now: () => 1_000, random: Math.random, newId: () => `y${++n}` };
  store.rights.set('y', { id: 'y', candidateId: 'me', track: 'yoga3', maxAttempts: 1, expiresAt: 2_000, revokedAt: null, orderId: null });
  const a = await take(env, 'me', 'yoga3');
  await submitAttempt(env, a.id, 'me');
  const c = await issueCredential(env, a.id, 'me');
  assert.match(c.number, /^YK-/);
  assert.equal((await verifyCredential(env, c.number)).status, 'valid');
});

test('受験中に合格点が変わっても、始めたときの制度で採点する', async () => {
  const { env, store } = setup();
  const a = await take(env, 'me', 'kentei', { 分野A: 2 });
  store.policies.push({ ...store.policies[0], version: 'demo-2', passRate: 1 });
  assert.equal((await submitAttempt(env, a.id, 'me')).passed, true);
});

test('受験中に問題が改訂されても、出した版のまま答えて採点する', async () => {
  const { env, store } = setup();
  const a = await take(env, 'me', 'kentei');
  const q = store.bank.find((x) => x.id === a.items[0].questionId)!;
  store.bank.push({ ...q, version: 2, answer: 3 });
  assert.equal((await submitAttempt(env, a.id, 'me')).correct, 8);
});

test('止めた受験権では始められない', async () => {
  const { env, store, clock } = setup();
  store.rights.get('me/kentei')!.revokedAt = clock.t;
  await assert.rejects(startAttempt(env, 'me', 'kentei'), code('no_entitlement'));
});

test('運営側の障害で無効にした受験は、回数にも待ち時間にも数えない。合格は無効にできない', async () => {
  const { env, clock } = setup({ retakeAfterHours: 24 });
  const a = await startAttempt(env, 'me', 'kentei');
  await assert.rejects(voidAttempt(env, a.id, 'staff', ' '), code('bad_choice'));
  await voidAttempt(env, a.id, 'staff', 'サーバーの障害');
  await assert.rejects(submitAttempt(env, a.id, 'me'), code('closed'));
  const b = await take(env, 'me', 'kentei', { 分野A: 3 });
  await submitAttempt(env, b.id, 'me');
  clock.t += 24 * 3_600_000;
  const c = await take(env, 'me', 'kentei');
  await submitAttempt(env, c.id, 'me');
  await assert.rejects(voidAttempt(env, c.id, 'staff', '障害'), code('too_late'));
});

test('問題に誤りがあったら、受けた全員を正解として数え直す。前の結果も残す', async () => {
  const { env, store } = setup();
  const a = await take(env, 'me', 'kentei', { 分野A: 3 });
  assert.equal((await submitAttempt(env, a.id, 'me')).passed, false);
  const wrong = a.items.find((i) => i.questionId.startsWith('kentei-0-'))!;
  const ok = await take(env, 'x', 'kentei');
  await submitAttempt(env, ok.id, 'x');
  const changed = await regradeQuestion(env, wrong.questionId, 1, 'staff', '正答の誤り');
  assert.deepEqual(changed, [{ attemptId: a.id, nowPassed: true }]);
  const after = (await env.store.attempt(a.id))!;
  assert.equal(after.result!.correct, 6);
  assert.equal(after.history[0].before.correct, 5);
  // 2回行っても、同じ結果になる。
  assert.deepEqual(await regradeQuestion(env, wrong.questionId, 1, 'staff', '正答の誤り'), []);
  assert.ok(store.credentials.size === 0);
});

test('不合格のとき、復習する分野と教科書のページを返す。安全の不合格も分かる', () => {
  const r: Result = { correct: 7, total: 10, safetyCorrect: 5, overallOk: false, safetyOk: true, criticalOk: false, passed: false, byField: { 呼吸の仕組み: { correct: 2, total: 5 }, 安全: { correct: 5, total: 5 } } };
  const p = publicResult(r, DEMO_QUALIFICATIONS.kentei.study, 0.8);
  assert.deepEqual(p.review.map((x) => x.field), ['呼吸の仕組み', '安全']);
  assert.ok(p.review.every((x) => x.pages.every((y) => y.href.startsWith('?entry=textbook#'))));
});

test('安全の問題30問で、10問の試験を3回、同じ問題を出さずに受けられる', async () => {
  // 必須にできる問題が多くても、必須に選ばれなかったものをふつうの問題として使う。
  const bank = ['安全'].flatMap((field) => Array.from({ length: 30 }, (_, n): Question => ({ id: `s${n}`, version: 1, track: 'kentei', field, text: `${n}`, choices: ['0', '1', '2', '3'], answer: 0, critical: n < 19 ? TOPICS[n % 5] : null, approved: true })));
  let repeats = 0;
  for (let k = 0; k < 40; k += 1) {
    const x = setup({ blueprint: { 安全: 10 }, criticalCount: 3, safety: { field: '安全', min: 8 } }, bank);
    for (let i = 0; i < k; i += 1) x.env.random();
    x.store.rights.get('me/kentei')!.maxAttempts = 3;
    const seen = new Set<string>();
    for (let i = 0; i < 3; i += 1) {
      const a = await take(x.env, 'me', 'kentei', {}, true);
      assert.equal(new Set(a.items.map((q) => q.questionId)).size, 10);
      for (const q of a.items) { if (seen.has(q.questionId)) repeats += 1; seen.add(q.questionId); }
      await submitAttempt(x.env, a.id, 'me');
    }
  }
  assert.ok(repeats <= 40, `重なり ${repeats} / 1200`);
});

test('答えのヒントになる組の問題は、1回の試験に1問だけ', async () => {
  const bank = SMALL_QUESTIONS.map((q) => (/^kentei-[01]-[0-4]$/.test(q.id) ? { ...q, group: '組' } : q));
  for (let k = 0; k < 30; k += 1) {
    const x = setup({}, bank); for (let i = 0; i < k; i += 1) x.env.random();
    const a = await startAttempt(x.env, 'me', 'kentei');
    assert.ok(a.items.filter((i) => bank.find((q) => q.id === i.questionId)!.group).length <= 1);
  }
  // 組だけで足りなくなっても、試験は始められる。
  const y = setup({}, SMALL_QUESTIONS.map((q) => ({ ...q, group: q.field === '分野A' ? '組' : null })));
  assert.equal((await startAttempt(y.env, 'me', 'kentei')).items.length, 8);
});

test('問題の選び方：前に出た問題を出さず、同じ組を重ねず、残りの回のことも考えて選ぶ', async () => {
  const { pickQuestions } = await import('../supabase/functions/_shared/certification');
  const make = (id: string, field: string, group: string | null = null, critical: Question['critical'] = null): Question => ({ id, version: 1, track: 'k', field, text: '', choices: ['a', 'b'], answer: 0, critical, group, approved: true });
  // Aは1回に2問。組「x」の3問は1回に1問しか出せないので、先に使わないと、3回目に足りなくなる。
  const pool = [make('x1', 'A', 'x'), make('x2', 'A', 'x'), make('x3', 'A', 'x'), make('a1', 'A'), make('a2', 'A'), make('a3', 'A'),
    ...(['stop', 'hold', 'refer'] as const).map((t, i) => make(`s${i}`, '安全', null, t))];
  const policy: Policy = { ...DEMO_POLICIES.kentei, blueprint: { A: 2, 安全: 1 }, criticalCount: 1, criticalAlways: null };
  for (let k = 0; k < 40; k += 1) {
    const seen = new Set<string>();
    for (let i = 0; i < 3; i += 1) {
      const p = pickQuestions(pool, policy, seen, 2 - i, Math.random);
      assert.equal(p.length, 3);
      assert.ok(p.every((x) => !seen.has(x.q.id)), `${i + 1}回目に、前の問題が出た`);
      assert.ok(p.filter((x) => x.q.group === 'x').length <= 1);
      assert.equal(p.filter((x) => x.must).length, 1);
      p.forEach((x) => seen.add(x.q.id));
    }
  }
});

test('公開してよい問題は、お試しの10問だけ。募集ページは、受付前に申し込めるように見せない', () => {
  const trial = JSON.parse(readFileSync('src/certification/trial.json', 'utf8')) as { id: string; choices: string[]; reasons: string[] }[];
  assert.deepEqual(trial.map((q) => q.id), Array.from({ length: 10 }, (_, i) => `T${String(i + 1).padStart(2, '0')}`));
  for (const q of trial) assert.deepEqual([q.choices.length, q.reasons.length], [4, 4]);
  for (const f of readdirSync('src/certification')) assert.doesNotMatch(readFileSync(`src/certification/${f}`, 'utf8'), /"id": ?"[A-G]\d\d"/, f);
  const page = readFileSync('src/certification/Landing.tsx', 'utf8');
  assert.match(page, /申込は準備中です/);
  for (const w of ['必ず合格', '治る方法', '監修', '政府公認', '政府認定', '国家資格です']) assert.ok(!page.includes(w), w);
  assert.match(readFileSync('src/certification/CertificationPreview.tsx', 'utf8'), /<Landing open=\{false\}/);
});

/* 呼吸検定と同じ形の、見本の問題。「本番・発声」の分野にも、救急の必須候補が1問ある。 */
const FIELDS = { しくみ: 9, 細胞: 7, 自律神経: 7, 睡眠: 6, 発声: 5, ヨガ: 6, 安全: 10 };
const LIKE: Question[] = Object.entries(FIELDS).flatMap(([field, n], f) => Array.from({ length: n * 3 + 4 }, (_, i): Question => (
  { id: `${field}-${i}`, version: 1, track: 'kentei', field, text: '見本', choices: ['0', '1', '2', '3'], answer: 0, critical: field === '安全' && i < 24 ? TOPICS[i % 5] : f === 4 && i === 0 ? 'emergency' : null, approved: true })));
const LIKE_POLICY = { minutes: 45, blueprint: FIELDS, passRate: 0.8, safety: { field: '安全', min: 8 }, criticalCount: 3, criticalAlways: 'emergency' as const, retakeAfterHours: 0 };
/** 発声の分野の救急の問題が、必須に選ばれた受験を作る。 */
async function withOutside(want = true) {
  const s = setup(LIKE_POLICY, LIKE);
  s.env.random = Math.random;
  for (let i = 0; i < 400; i += 1) {
    s.store.rights.set(`p${i}/kentei`, { id: `r${i}`, candidateId: `p${i}`, track: 'kentei', maxAttempts: 3, expiresAt: Infinity, revokedAt: null, orderId: null });
    const a = await startAttempt(s.env, `p${i}`, 'kentei');
    if (a.items.some((x) => x.questionId === '発声-0') === want) return { ...s, a, who: `p${i}` };
  }
  throw new Error('作れない');
}
/** 必須・安全の必須でない問題・ほかの問題を、決めた数だけ間違えて提出する。 */
async function submitWith(want: boolean, wrong: { outside?: boolean; must?: number; safety?: number; rest?: number }) {
  const { env, a, who } = await withOutside(want);
  let { must = 0, safety = 0, rest = 0 } = wrong;
  for (const [i, x] of a.items.entries()) {
    const q = (await env.store.question(x.questionId, x.version))!;
    let bad = false;
    if (x.must) { if (q.id === '発声-0' ? wrong.outside : must > 0) { bad = true; if (q.id !== '発声-0') must -= 1; } }
    else if (q.field === '安全') { if (safety > 0) { bad = true; safety -= 1; } }
    else if (rest > 0) { bad = true; rest -= 1; }
    await saveAnswer(env, a.id, who, i, x.order.indexOf(bad ? 1 : 0));
  }
  const r = await submitAttempt(env, a.id, who);
  return [r.correct, r.safetyCorrect, r.overallOk, r.safetyOk, r.criticalOk, r.passed];
}

test('採点の5つの場合：全体・安全・必須を別々に見て、3つともそろったときだけ合格', async () => {
  assert.deepEqual(await submitWith(true, { outside: true }), [49, 10, true, true, false, false], '① 安全の外にある救急の必須だけを間違えた');
  assert.deepEqual(await submitWith(true, { safety: 3, rest: 2 }), [45, 7, true, false, true, false], '② 安全が7問');
  assert.deepEqual(await submitWith(true, { safety: 2, rest: 8 }), [40, 8, true, true, true, true], '③ ちょうど合格');
  assert.deepEqual(await submitWith(true, { rest: 11 }), [39, 10, false, true, true, false], '④ 全体が1問足りない');
  assert.deepEqual(await submitWith(true, {}), [50, 10, true, true, true, true], '⑤ 全問正解');
  assert.deepEqual(await submitWith(false, { must: 1 }), [49, 9, true, true, false, false], '安全の分野の必須を1問間違えた');
  assert.deepEqual(await submitWith(false, { safety: 1 }), [49, 9, true, true, true, true], '必須に選ばれなかった安全の問題を1問間違えた');
});

test('必須3問：1問は必ず救急、残り2問はほかの4領域から別々に。分野ごとの数は変わらない', async () => {
  const { pickQuestions } = await import('../supabase/functions/_shared/certification');
  const policy: Policy = { ...DEMO_POLICIES.kentei, ...LIKE_POLICY };
  const outside = new Set<boolean>();
  for (let k = 0; k < 150; k += 1) {
    const seen = new Set<string>();
    for (let i = 0; i < 3; i += 1) {
      const p = pickQuestions(LIKE.filter((q) => q.track === 'kentei'), policy, seen, 2 - i, Math.random);
      const topics = p.filter((x) => x.must).map((x) => x.q.critical);
      assert.equal(topics.length, 3);
      assert.equal(new Set(topics).size, 3);
      assert.equal(topics.filter((t) => t === 'emergency').length, 1);
      assert.deepEqual(Object.fromEntries(Object.keys(FIELDS).map((f) => [f, p.filter((x) => x.q.field === f).length])), FIELDS);
      // 安全のほかの分野の必須候補は、必須のときだけ出る。
      assert.ok(p.filter((x) => x.q.critical && x.q.field !== '安全').every((x) => x.must));
      if (i === 0) outside.add(p.some((x) => x.must && x.q.field !== '安全'));
      p.forEach((x) => seen.add(x.q.id));
    }
  }
  assert.equal(outside.size, 2, '安全の外の救急の問題も、中の問題も、必須に選ばれる');
  assert.throws(() => pickQuestions(LIKE.filter((q) => q.critical !== 'emergency'), policy, new Set(), 0, Math.random), code('not_enough_questions'));
});

test('一緒に出さない問題の組：組の無い問題どうしでも、同じ試験に並ばない', () => {
  const q = (id: string): Question => ({ id, version: 1, track: 'kentei', field: 'A', text: id, choices: ['正', '誤1', '誤2', '誤3'], answer: 0, critical: null, approved: true });
  const pool = ['a', 'b', 'c', 'd', 'e'].map(q);
  const base: Policy = { ...DEMO_POLICIES.kentei, blueprint: { A: 3 }, criticalCount: 0, criticalAlways: null };
  let n = 7; const random = () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
  const both = (apart: Policy['apart']) => Array.from({ length: 200 }, () => pickQuestions(pool, { ...base, apart }, new Set(), 0, random)).filter((d) => ['a', 'b'].every((id) => d.some((x) => x.q.id === id))).length;
  assert.ok(both(undefined) > 0, '指定しなければ、並ぶことがある');
  assert.equal(both([['a', 'b']]), 0);
  // 新しい問題が a・b・c だけになっても、a と b を並べず、前に出た問題で補う。
  const later = Array.from({ length: 200 }, () => pickQuestions(pool, { ...base, apart: [['a', 'b']] }, new Set(['d', 'e']), 0, random));
  assert.ok(later.every((d) => d.length === 3 && !['a', 'b'].every((id) => d.some((x) => x.q.id === id))));
});
