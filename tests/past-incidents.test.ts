import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GRACE_DAYS, LEAVE_REASONS, canJoin, checks, closingSteps, dunning, entitled, has, leaveReasons, phase, recovered, stopFrom, trusted, type Charge, type Contract, type Grant, type Snapshot } from '../supabase/functions/_shared/dues';

/* 前の仕組みで起きた問題を、架空の会員で再現する受入試験（会費と教材）。検定の注文の分は certification-server.test.ts の「過去事例」。 */
const DAY = 86_400_000;
const T0 = Date.parse('2027-05-01T00:00:00+09:00');
const con = (over: Partial<Contract> = {}): Contract => ({ id: 'c1', customer: '架空A', provider: 'stripe', remote: 'active', checkedAt: T0, paidUntil: T0 + 30 * DAY, failedAt: null, nextTryAt: null, leaveAskedAt: null, endsAt: null, endedAt: null, onLeave: false, suspended: false, previous: null, ...over });
const fee = (over: Partial<Charge> = {}): Charge => ({ id: 'p1', customer: '架空A', contract: 'c1', order: null, month: '2027-05', at: T0, amount: 1100, state: 'paid', ...over });
const grant = (item: string, from: Grant['from'], over: Partial<Grant> = {}): Grant => ({ id: `${item}${JSON.stringify(from)}`, customer: '架空A', item, from, until: null, stoppedAt: null, ...over });
const snap = (over: Partial<Snapshot> = {}): Snapshot => ({ contracts: [], charges: [], orders: [], grants: [], memberItems: [], passed: [], maybeSame: [], ...over });
const only = (s: Snapshot, now = T0) => Object.fromEntries(Object.entries(checks(s, now)).filter(([, v]) => v.length));

test('過去事例1：複数の検定を買っても、会費の契約は1つ。PayPal・STORES・決済失敗中の人にも、2つ目を作らない', () => {
  for (const provider of ['stripe', 'paypal', 'stores'] as const) for (const remote of ['trialing', 'incomplete', 'active', 'past_due', 'unpaid', 'paused', 'unknown'] as const) assert.equal(canJoin([con({ provider, remote })], '架空A', 'no'), 'has_contract');
  assert.equal(canJoin([], '架空A', 'no'), 'ok');
  for (const a of ['yes', 'not_sure'] as const) assert.equal(canJoin([], '架空A', a), 'ask_office');
  // もし同じ月に2回徴収されたら、その日のうちに一覧に出る。
  assert.deepEqual(only(snap({ charges: [fee(), fee({ id: 'p2', contract: 'c2' })] })), { '二重決済の可能性': ['p1', 'p2'] });
  assert.deepEqual(only(snap({ contracts: [con(), con({ id: 'c2', provider: 'paypal' })] })), { '二重決済の可能性': ['c1', 'c2'] });
});

test('過去事例2：重なった契約の片方を止めても、退会にならない', () => {
  const both = [con(), con({ id: 'c2', provider: 'paypal' })];
  const after = [both[0], { ...both[1], remote: 'canceled' as const, endedAt: T0 }];
  const grants = stopFrom([grant('e-book', { contract: 'c1' }), grant('e-book', { contract: 'c2' })], { contract: 'c2' }, T0);
  assert.deepEqual([phase(after[0], T0), phase(after[1], T0), has(grants, '架空A', 'e-book', T0)], ['有料会員', '契約終了', true]);
  assert.deepEqual(only(snap({ contracts: after, grants, memberItems: ['e-book'] })), {});
});

test('過去事例3：休会にしたのに決済会社の契約が動いていれば、一覧に出す', () => {
  const c = con({ onLeave: true });
  assert.deepEqual([phase(c, T0), entitled(c, T0)], ['休会', false]);
  assert.deepEqual(only(snap({ contracts: [c] })), { '退会後も有効な決済契約': ['c1（休会中なのに課金が続く）'] });
  assert.deepEqual(only(snap({ contracts: [{ ...c, remote: 'paused' }] })), {});
});

test('過去事例4：退会後も決済契約が残れば、完了と言わず、一覧に出す', () => {
  const c = con({ provider: 'paypal', endedAt: T0 });
  assert.equal(phase(c, T0), '確認が必要');
  assert.equal(closingSteps({ contract: 'c1', refund: [] }, [c], []).done, false);
  assert.deepEqual(only(snap({ contracts: [c] })), { '退会後も有効な決済契約': ['c1'] });
  assert.equal(closingSteps({ contract: 'c1', refund: [] }, [{ ...c, remote: 'canceled' }], []).done, true);
  // 反対の不一致：決済会社では終わっているのに、YOGA AIでは続いている。
  assert.equal(phase(con({ remote: 'canceled' }), T0), '確認が必要');
  assert.deepEqual(only(snap({ contracts: [con({ remote: 'canceled' })] })), { '退会後も有効な決済契約': ['c1（決済会社の側だけ終わっている）'] });
  // 確かめられていない（通信できない）ときも、完了にしない。
  assert.equal(closingSteps({ contract: 'c1', refund: [] }, [{ ...c, remote: 'unknown' }], []).done, false);
});

test('過去事例5：決済に失敗しても、買った教材は消えない。会員の特典も10日は続く。支払いが戻れば同じ契約で続く', () => {
  const failed = con({ remote: 'past_due', failedAt: T0, nextTryAt: T0 + 5 * DAY });
  assert.deepEqual([phase(failed, T0 + DAY), phase({ ...failed, nextTryAt: null }, T0 + DAY), phase(failed, T0 + GRACE_DAYS * DAY)], ['再請求中', '決済失敗', '未払い']);
  assert.deepEqual([entitled(failed, T0 + 9 * DAY), entitled(failed, T0 + 10 * DAY)], [true, false]);
  const grants = stopFrom([grant('会員の図鑑', { contract: 'c1' }), grant('3級e-book', { order: 'o1' })], { contract: 'c1' }, T0 + 10 * DAY);
  assert.deepEqual([has(grants, '架空A', '会員の図鑑', T0 + 11 * DAY), has(grants, '架空A', '3級e-book', T0 + 11 * DAY)], [false, true]);
  const back = recovered(failed, T0 + 30 * DAY, T0 + 6 * DAY);
  assert.deepEqual([back.id, phase(back, T0 + 6 * DAY)], ['c1', '有料会員']);
  assert.deepEqual([0, 1, 5, 8, 10, 11].map((d) => dunning(failed, T0 + d * DAY)), ['カードの更新をお願いする', null, 'もう一度お願いする', '特典が止まることを知らせる', '特典を止め、連盟へ知らせる', null]);
  // 退会を申し込んだ人、支払いの戻った人には、催促しない。
  assert.deepEqual([dunning({ ...failed, leaveAskedAt: T0 }, T0), dunning(back, T0)], [null, null]);
  assert.deepEqual(only(snap({ contracts: [failed], charges: [fee({ state: 'failed' })] })), { '決済エラー': ['c1'], '未回収金': ['架空A 2027-05 1100円'] });
  assert.deepEqual(only(snap({ charges: [fee({ state: 'failed' }), fee({ id: 'p2', at: T0 + 5 * DAY })] })), {}, 'あとから払えた分は、未回収に数えない');
});

test('過去事例6：1つの検定の返金や退会で、別の教材・別の検定の権限が消えない', () => {
  const items: [string, Grant['from']][] = [['3級e-book', { order: 'o1' }], ['太陽礼拝動画', { order: 'o1' }], ['マネージャー動画', { order: 'o2' }], ['マネージャーPDF', { order: 'o2' }], ['会員の図鑑', { contract: 'c1' }]];
  const all = items.map(([i, f]) => grant(i, f));
  const left = (g: Grant[]) => items.map(([i]) => has(g, '架空A', i, T0 + DAY));
  assert.deepEqual(left(stopFrom(all, { order: 'o1' }, T0)), [false, false, true, true, true]);
  assert.deepEqual(left(stopFrom(all, { order: 'o2' }, T0)), [true, true, false, false, true]);
  assert.deepEqual(left(stopFrom(all, { contract: 'c1' }, T0)), [true, true, true, true, false]);
  // 同じ教材を2つの注文で持っていれば、片方の返金では消えない。別の人の権限にも触れない。
  const twice = stopFrom([grant('太陽礼拝動画', { order: 'o1' }), grant('太陽礼拝動画', { order: 'o2' }), grant('太陽礼拝動画', { order: 'o9' }, { customer: '架空B' })], { order: 'o1' }, T0);
  assert.deepEqual([has(twice, '架空A', '太陽礼拝動画', T0), has(twice, '架空B', '太陽礼拝動画', T0)], [true, true]);
});

test('過去事例7：返金と継続課金の停止は別。両方を確かめるまで完了にしない。返金後にまた課金されたら分かる', () => {
  const stop = { contract: 'c1', refund: ['p1'] };
  const run = (remote: Contract['remote'], state: Charge['state']) => closingSteps(stop, [con({ remote, endedAt: T0 })], [fee({ state })]).done;
  assert.deepEqual([run('active', 'refunded'), run('canceled', 'refund_asked'), run('canceled', 'refund_failed'), run('canceled', 'refunded')], [false, false, false, true]);
  assert.deepEqual(only(snap({ charges: [fee({ state: 'refund_asked' })] })), { '返金処理中': ['p1'] });
  assert.deepEqual(only(snap({ charges: [fee({ state: 'refunded' }), fee({ id: 'p2', month: '2027-06', at: T0 + 31 * DAY })] })), { '返金後に課金が発生': ['p2'] });
});

test('過去事例8：解約予約の人は、払ってある期間の終わりまで使える。再入会は新しい契約で、前の契約とつなぐ', () => {
  const c = con({ leaveAskedAt: T0, endsAt: T0 + 30 * DAY });
  assert.deepEqual([phase(c, T0), entitled(c, T0), canJoin([c], '架空A', 'no')], ['解約予約', true, 'has_contract']);
  const ended = { ...c, remote: 'canceled' as const, endedAt: T0 + 30 * DAY };
  assert.equal(canJoin([ended], '架空A', 'no'), 'ok');
  assert.deepEqual([con({ suspended: true }), con({ remote: 'trialing' }), con({ remote: 'incomplete' })].map((x) => phase(x, T0)), ['資格停止', '無料期間中', '支払処理中']);
});

test('運営の10の確認項目：1つずつ別に拾う。問題の無い人は、どこにも出ない', () => {
  const good = snap({ contracts: [con()], charges: [fee()], grants: [grant('e-book', { contract: 'c1' })], memberItems: ['e-book'], orders: [{ id: 'o1', customer: '架空A', status: 'paid', paidAt: T0, hasRight: true, attention: null, refundAskedAt: null }], passed: [{ customer: '架空A', track: 'kentei', at: T0, certificate: 'BK-1', named: true }] });
  assert.deepEqual(only(good), {});
  assert.equal(Object.keys(checks(good, T0)).length, 10);
  assert.deepEqual(only({ ...good, orders: [{ ...good.orders[0], hasRight: false }] }), { '決済済みだが受験できない注文': ['o1'] });
  assert.deepEqual(only({ ...good, orders: [{ ...good.orders[0], hasRight: false, refundAskedAt: T0 }] }), { '返金処理中': ['o1'] });
  assert.deepEqual(only({ ...good, grants: [] }), { '支払済みだが教材を閲覧できない会員': ['架空A'] });
  assert.deepEqual(only({ ...good, passed: [{ ...good.passed[0], certificate: null, named: false }] }), { '合格済みだが合格証が発行されていない人': ['架空A kentei（氏名の登録待ち）'] });
  assert.deepEqual(only({ ...good, maybeSame: [['架空A', '架空B']] }), { '複数アカウントの確認が必要': ['架空A と 架空B'] });
});

test('過去の合格：自己入力の点数は、システムの採点と同じに扱わない。退会の理由は任意で、退会を止めない', () => {
  assert.deepEqual((['システムの採点', '連盟が原本で確認', '連盟の一覧だけ', '本人の自己入力'] as const).map(trusted), [true, true, false, false]);
  assert.equal(LEAVE_REASONS.length, 9);
  assert.deepEqual([undefined, null, 'x', ['知らない答え'], ['その他', '決済上の問題']].map(leaveReasons), [[], [], [], [], ['決済上の問題', 'その他']]);
});

test('試作は、どこからも呼ばれず、通信もしない', () => {
  assert.doesNotMatch(readFileSync('supabase/functions/_shared/dues.ts', 'utf8'), /fetch\(|Deno\.|https?:\/\/|import /);
});
