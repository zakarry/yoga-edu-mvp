import { useMemo, useState } from 'react';
import { handleWebhook } from '../../supabase/functions/_shared/certificationApi';
import { ExamJourney } from './ExamJourney';
import type { LegalPageId } from './LegalPage';
import { demoEvent } from './demoOrders';
import { DEMO_POLICIES } from './demoServer';
import { DEMO_PEOPLE, type World } from './demoWorld';

/* 見本：受験者の画面を、サーバーの窓口と同じ入口につなぐ。 */
export function JourneyPreview({ world, onLegal }: { world: World; onLegal: (id: LegalPageId) => void }) {
  const [who, setWho] = useState(DEMO_PEOPLE[0].id);
  const { certs, orders, deps } = world;
  const call = useMemo(() => world.call({ id: who, admin: false, mfa: false }), [world, who]);
  const p = DEMO_POLICIES.kentei;
  const total = Object.values(p.blueprint).reduce((n, x) => n + x, 0);
  return (
    <>
      <div className="ct-demo ct-demo-top">
        <b>見本の会員</b>
        {DEMO_PEOPLE.map((m) => <button key={m.id} type="button" aria-pressed={who === m.id} onClick={() => setWho(m.id)}>{m.label}</button>)}
      </div>
      <ExamJourney
        key={who} call={call} onLegal={onLegal} account={`見本の会員（${DEMO_PEOPLE.find((m) => m.id === who)!.label}）`} track="kentei" title="呼吸検定"
        facts={[['問題数', `${total}問`], ['時間', `${p.minutes}分`], ['合格', `${Math.ceil(total * p.passRate)}問以上`], ['安全の問題', `${p.blueprint[p.safety.field]}問中${p.safety.min}問以上`], ['必ず正解する問題', `${p.criticalCount}問とも`]]}
        afterOrder={({ order }, done) => (
          <section className="ct-card">
            <h2>ここから、Stripeの支払い画面へ移ります</h2>
            <p>カード番号は、Stripeの画面で入れてもらいます。YOGA AIには届きません。見本なので、お金は動きません。</p>
            <div className="ct-row">
              <button type="button" className="ct-main" onClick={async () => { await handleWebhook(deps, demoEvent(orders.all.get(order)!, 'paid')); done(true); }}>（見本）支払いが済んだことにする</button>
              <button type="button" onClick={async () => { const o = orders.all.get(order)!; await handleWebhook(deps, demoEvent(o, 'paid')); await handleWebhook(deps, { ...demoEvent(o, 'paid'), ref: 'pay_demo_second' }); done(true); }}>（見本）2回払ってしまったことにする</button>
              <button type="button" onClick={() => done()}>支払わずに戻る</button>
            </div>
          </section>
        )}
        helper={(attempt, refresh) => {
          const fill = async (miss: boolean) => {
            const a = (await certs.attempt(attempt))!;
            for (const [index, x] of a.items.entries()) {
              const right = x.order.indexOf(certs.bank.find((q) => q.id === x.questionId)!.answer);
              await call('answer', { attempt, index, choice: miss && x.must ? (right + 1) % 4 : right });
            }
            await refresh();
          };
          return (
            <div className="ct-demo"><b>見本用の近道</b>
              <button type="button" onClick={() => void fill(false)}>全部に正解を入れる</button>
              <button type="button" onClick={() => void fill(true)}>必須問題だけ間違える</button>
            </div>
          );
        }}
      />
    </>
  );
}
