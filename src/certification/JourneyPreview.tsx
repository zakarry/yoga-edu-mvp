import { useMemo, useState } from 'react';
import { handleRequest, handleWebhook, type Deps } from '../../supabase/functions/_shared/certificationApi';
import { ExamJourney, type Call } from './ExamJourney';
import { DEMO_MEMBERS, demoEvent, demoOrderEnv, demoOrders } from './demoOrders';
import { DEMO_POLICIES, demoStore } from './demoServer';

/* 見本：受験者の画面を、サーバーの窓口と同じ入口につなぐ。記録は、この画面を閉じると消える。 */
export function JourneyPreview() {
  const [who, setWho] = useState('demo-free');
  const { certs, orders, deps } = useMemo(() => {
    const certs = demoStore();
    const orders = demoOrders(certs);
    for (const [id, m] of Object.entries(DEMO_MEMBERS)) orders.members.set(id, m.membership(Date.now()));
    const env = demoOrderEnv(certs, orders);
    // 1つの操作が終わるまで、次の操作を待たせる（本番ではDBの鍵が同じ働きをする）。
    let last: Promise<unknown> = Promise.resolve();
    const deps: Deps = { ...env, locked: (_who, work) => { const next = last.catch(() => {}).then(() => work({ store: env.store, orders: env.orders, attention: async () => [] })); last = next; return next; } };
    return { certs, orders, deps };
  }, []);
  const call = useMemo((): Call => (action, body) => handleRequest(deps, { id: who, admin: false, mfa: false }, { action, ...body }), [deps, who]);
  const p = DEMO_POLICIES.kentei;
  const total = Object.values(p.blueprint).reduce((n, x) => n + x, 0);
  return (
    <>
      <div className="ct-demo ct-demo-top">
        <b>見本の会員</b>
        {Object.entries(DEMO_MEMBERS).map(([id, m]) => <button key={id} type="button" aria-pressed={who === id} onClick={() => setWho(id)}>{m.label}</button>)}
      </div>
      <ExamJourney
        key={who} call={call} track="kentei" title="呼吸検定"
        facts={[['問題数', `${total}問`], ['時間', `${p.minutes}分`], ['合格', `${Math.round(p.passRate * 100)}%以上`], ['安全の問題', `${p.blueprint[p.safety.field]}問中${p.safety.min}問以上`], ['必ず正解する問題', `${p.criticalCount}問とも`]]}
        afterOrder={({ order }, done) => (
          <section className="ct-card">
            <h2>ここから、Stripeの支払い画面へ移ります</h2>
            <p>カード番号は、Stripeの画面で入れてもらいます。YOGA AIには届きません。見本なので、お金は動きません。</p>
            <div className="ct-row">
              <button type="button" className="ct-main" onClick={async () => { await handleWebhook(deps, demoEvent(orders.all.get(order)!, 'paid')); done(); }}>（見本）支払いが済んだことにする</button>
              <button type="button" onClick={done}>支払わずに戻る</button>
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
