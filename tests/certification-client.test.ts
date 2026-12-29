import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { certificationCall, isCheckout } from '../src/certification/client';
import { showKentei, showKenteiDesk } from '../src/certification/preview';

test('検定の本物の画面は、設定を入れたときだけ出る', () => {
  assert.equal(showKentei(undefined, '?entry=kentei'), false);
  assert.equal(showKentei('off', '?entry=kentei'), false);
  assert.equal(showKentei('on', '?entry=karte'), false);
  assert.equal(showKentei('on', '?entry=kentei&exam=paid'), true);
  for (const [setting, query, shown] of [[undefined, 'kentei-desk', false], ['on', 'kentei', false], ['on', 'kentei-desk', true]] as const) assert.equal(showKenteiDesk(setting, `?entry=${query}`), shown);
  assert.equal(showKentei('on', '?entry=kentei-desk'), false);
  for (const f of ['Kentei', 'KenteiDesk', 'StaffDesk', 'NumberCheck', 'ExamJourney', 'Landing', 'LegalPage', 'client', 'saleInfo']) assert.doesNotMatch(readFileSync(`src/certification/${f}.${f === 'client' || f === 'saleInfo' ? 'ts' : 'tsx'}`, 'utf8'), /from '\.\/demo/, '見本の問題を本物の画面に混ぜない');
});

test('窓口への通信：DBと同じ地域で動かし、通信が切れたときだけやり直す', async () => {
  const seen: { url: string; init: RequestInit }[] = [];
  let cut = 2;
  const call = certificationCall('https://x.test', 'anon', async () => 'me', async (url, init) => { seen.push({ url, init }); if (cut > 0) { cut -= 1; throw new TypeError('network'); } return Response.json({ saved: true }); }, async () => {});
  assert.deepEqual(await call('answer', { index: 1, action: 'staff.void' }), { status: 200, body: { saved: true } });
  assert.equal(seen.length, 3);
  assert.match(seen[0].url, /\/functions\/v1\/certification\?forceFunctionRegion=ap-southeast-1$/);
  assert.equal(JSON.parse(seen[0].init.body as string).action, 'answer', '中身から操作の名前を書き換えられない');
  cut = 9;
  const lost = await call('status');
  assert.equal(lost.status, 0);
  assert.match((lost.body as { error: string }).error, /通信できませんでした/);
  let n = 0;
  const refused = certificationCall('https://x.test', 'anon', async () => null, async () => { n += 1; return Response.json({ error: 'だめ' }, { status: 409 }); }, async () => {});
  assert.equal((await refused('start')).status, 409);
  assert.equal(n, 1, '断られたときは、くり返さない');
});

test('支払いの画面は、Stripeのアドレスだけを開く', () => {
  assert.equal(isCheckout('https://checkout.stripe.com/c/pay/cs_test_1'), true);
  for (const u of ['http://checkout.stripe.com/', 'https://checkout.stripe.com.evil.example/', 'javascript:alert(1)', 'https://example.invalid/?exam=stand-in', '']) assert.equal(isCheckout(u), false, u);
});
