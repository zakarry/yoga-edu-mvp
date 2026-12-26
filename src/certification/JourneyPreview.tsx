import { useMemo, useState } from 'react';
import { handleWebhook } from '../../supabase/functions/_shared/certificationApi';
import { CertificateSheet, type Certificate } from './CertificateSheet';
import { ExamJourney } from './ExamJourney';
import { demoEvent } from './demoOrders';
import { DEMO_POLICIES } from './demoServer';
import { DEMO_PEOPLE, type World } from './demoWorld';

/* 見本：受験者の画面を、サーバーの窓口と同じ入口につなぐ。 */
export function JourneyPreview({ world }: { world: World }) {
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
        key={who} call={call} track="kentei" title="呼吸検定"
        facts={[['問題数', `${total}問`], ['時間', `${p.minutes}分`], ['合格', `${Math.round(p.passRate * 100)}%以上`], ['安全の問題', `${p.blueprint[p.safety.field]}問中${p.safety.min}問以上`], ['必ず正解する問題', `${p.criticalCount}問とも`]]}
        afterOrder={({ order }, done) => (
          <section className="ct-card">
            <h2>ここから、Stripeの支払い画面へ移ります</h2>
            <p>カード番号は、Stripeの画面で入れてもらいます。YOGA AIには届きません。見本なので、お金は動きません。</p>
            <div className="ct-row">
              <button type="button" className="ct-main" onClick={async () => { await handleWebhook(deps, demoEvent(orders.all.get(order)!, 'paid')); done(); }}>（見本）支払いが済んだことにする</button>
              <button type="button" onClick={async () => { const o = orders.all.get(order)!; await handleWebhook(deps, demoEvent(o, 'paid')); await handleWebhook(deps, { ...demoEvent(o, 'paid'), ref: 'pay_demo_second' }); done(); }}>（見本）2回払ってしまったことにする</button>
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

const STATUS: Record<string, string> = { valid: '有効です', expired: '期限が切れています', revoked: '取り消されています', not_found: 'この番号は見つかりません' };
type Found = { status: string; number?: string; name?: string; certifier?: string; issuedOn?: string; expiresOn?: string | null };

/** だれでも使える、合格番号の確認。氏名・メール・生年月日・点数は出ない。 */
export function NumberCheck({ world }: { world: World }) {
  const call = useMemo(() => world.call(null), [world]);
  const [number, setNumber] = useState('');
  const [code, setCode] = useState('');
  const [found, setFound] = useState<Found | null>(null);
  const [sheet, setSheet] = useState<Certificate | null>(null);
  const [error, setError] = useState('');
  const recover = async (extra: object = {}) => {
    const r = await call('recover', { number, code, ...extra });
    if (r.status === 200) { setSheet(r.body as Certificate); setError(''); } else setError((r.body as { error: string }).error);
  };
  if (sheet) return <CertificateSheet certificate={sheet} onClose={() => setSheet(null)} onHide={(on) => void recover({ hide: on })} onForget={() => void recover({ forgetName: true })} />;
  return (
    <>
      <section className="ct-card">
        <h1>合格番号を確かめる</h1>
        <p>合格証の番号が本物かどうかを、だれでも確かめられます。氏名や点数は出ません。番号が有効でも、見せた人が本人だという証明にはなりません。</p>
        <form className="ct-verify" onSubmit={(e) => { e.preventDefault(); void call('verify', { number }).then((r) => setFound(r.status === 200 ? r.body as Found : { status: 'not_found' })); }}>
          <label>合格番号<input value={number} maxLength={40} onChange={(e) => setNumber(e.target.value)} placeholder="BK-XXXXX-XXXXX" autoComplete="off" /></label>
          <button type="submit" className="ct-main">確かめる</button>
        </form>
        <div role="status">{found && (
          <div className="ct-found" data-status={found.status}>
            <b>{STATUS[found.status]}</b>
            {found.status !== 'not_found' && <><span>資格：{found.name}</span><span>合格番号：{found.number}</span><span>発行日：{found.issuedOn}</span><span>有効期間：{found.expiresOn ? `${found.expiresOn}まで` : '期限なし'}</span><span>認定：{found.certifier}</span></>}
          </div>
        )}</div>
      </section>
      <section className="ct-card">
        <h2>合格証をなくした方</h2>
        <p>YOGA AIにログインできる方は、受験の画面から、いつでも出し直せます。登録を消した方は、合格番号と再発行コードを入れてください。両方とも分からない方は、連盟が本人確認をして対応します。</p>
        <form className="ct-verify" onSubmit={(e) => { e.preventDefault(); void recover(); }}>
          <label>合格番号<input value={number} maxLength={40} onChange={(e) => setNumber(e.target.value)} autoComplete="off" /></label>
          <label>再発行コード<input value={code} maxLength={40} onChange={(e) => setCode(e.target.value)} placeholder="XXXX-XXXX-XXXX-XXXX" autoComplete="off" /></label>
          <button type="submit">合格証を出し直す</button>
        </form>
        {error && <p className="ct-error" role="alert">{error}</p>}
      </section>
    </>
  );
}
