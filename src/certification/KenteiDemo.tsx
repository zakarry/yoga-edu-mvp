import { useMemo, useState } from 'react';
import { handleWebhook } from '../../supabase/functions/_shared/certificationApi';
import { Kentei } from './Kentei';
import { demoEvent } from './demoOrders';
import { DEMO_PEOPLE, demoWorld } from './demoWorld';

/*
  2026-12-29: 確認用のアドレスで触れる、呼吸検定の見本。画面は本物と同じで、つなぐ先だけが見本。
  ログイン、支払い、試験問題（足し算）は見本。どこにも送らず、画面を開き直すと消える。
*/
export function KenteiDemo() {
  const world = useMemo(() => demoWorld(), []);
  const [on, setOn] = useState(false);
  const call = useMemo(() => world.call(on ? { id: DEMO_PEOPLE[0].id, admin: false, mfa: false } : null), [world, on]);
  return (
    <>
      <p className="ct-sample" role="note"><b>確認用の見本です。</b>申込みと支払いは行われません。料金・規約・販売者は未決定です。</p>
      <Kentei sample={{
        call, user: on ? { id: DEMO_PEOPLE[0].id, email: '見本の会員' } : null, login: () => setOn(true),
        pay: (order, done) => (
          <section className="ct-card">
            <h2>ここから、Stripeの支払い画面へ移ります</h2>
            <p>見本なので、お金は動きません。</p>
            <div className="ct-row">
              <button type="button" className="ct-main" onClick={async () => { await handleWebhook(world.deps, demoEvent(world.orders.all.get(order)!, 'paid')); done(true); }}>（見本）支払いが済んだことにする</button>
              <button type="button" onClick={() => done()}>支払わずに戻る</button>
            </div>
          </section>
        ),
      }} />
    </>
  );
}
