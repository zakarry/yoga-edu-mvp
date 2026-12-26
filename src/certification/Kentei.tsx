import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ExamJourney } from './ExamJourney';
import { NumberCheck } from './NumberCheck';
import { Landing } from './Landing';
import { certificationCall, isCheckout } from './client';
import { KENTEI, KENTEI_FACTS } from './facts';
import './certification.css';

/*
  2026-12-26: 呼吸検定の本物の画面。募集 → 申込 → 支払い（Stripe）→ 受験 → 合格証。
  VITE_KENTEI を設定したときだけ出る。設定していない本番では、アドレスを開いても出ない。
*/
type View = 'landing' | 'journey' | 'number';

export function Kentei() {
  const back = new URLSearchParams(window.location.search).get('exam');
  const [view, setView] = useState<View>(back ? 'journey' : 'landing');
  const [user, setUser] = useState<string | null | undefined>(undefined);
  const [waiting, setWaiting] = useState(back === 'paid');
  const [late, setLate] = useState(false);
  const call = useMemo(() => certificationCall(
    import.meta.env.VITE_SUPABASE_URL as string, import.meta.env.VITE_SUPABASE_ANON_KEY as string,
    async () => (await supabase?.auth.getSession())?.data.session?.access_token ?? null,
  ), []);

  useEffect(() => {
    if (!supabase) { setUser(null); return undefined; }
    void supabase.auth.getSession().then(({ data }) => setUser(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  // 支払いから戻った直後は、決済会社からの知らせが届くまで少しかかる。届くまで確かめ直す。
  useEffect(() => {
    if (!waiting || !user) return undefined;
    let stop = false;
    void (async () => {
      for (let i = 0; i < 15 && !stop; i += 1) {
        const r = await call('status', { track: 'kentei' });
        const s = r.body as { left?: number; open?: boolean };
        if (r.status === 200 && ((s.left ?? 0) > 0 || s.open)) break;
        if (i === 14) setLate(true);
        await new Promise((done) => { setTimeout(done, 2000); });
      }
      if (stop) return;
      window.history.replaceState(null, '', '/?entry=kentei');
      setWaiting(false);
    })();
    return () => { stop = true; };
  }, [waiting, user, call]);

  const tab = (v: View, label: string) => <button type="button" aria-pressed={view === v} onClick={() => { setView(v); window.scrollTo(0, 0); }}>{label}</button>;
  return (
    <main className="ct">
      <nav className="ct-tabs ct-tabs3" aria-label="呼吸検定">{tab('landing', '検定について')}{tab('journey', '申込・受験')}{tab('number', '合格番号の確認')}</nav>
      {view === 'landing' && <Landing open facts={KENTEI} onApply={() => setView('journey')} onTextbook={() => window.location.assign('/?entry=textbook')} />}
      {view === 'number' && <NumberCheck call={call} />}
      {view === 'journey' && (user === undefined ? <p role="status">読み込んでいます。</p>
        : user === null ? (
          <section className="ct-card">
            <h1>ログインしてください</h1>
            <p>申込と受験には、YOGA AIへの無料の登録が必要です。ログインのあと、このページをもう一度開いてください。</p>
            <p><a href="/">YOGA AIを開いて、ログイン・無料登録をする</a></p>
          </section>
        ) : waiting ? (
          <section className="ct-card"><h1>お支払いを確かめています</h1><p role="status">このまま少しお待ちください。画面を閉じても、申込は消えません。</p></section>
        ) : (
          <>
            {late && <p className="ct-error" role="alert">お支払いの確認に時間がかかっています。もう一度支払わずに、少し待ってからこのページを開き直してください。変わらないときは、連盟へ連絡してください。</p>}
            <ExamJourney
              key={user} call={call} track="kentei" title="呼吸検定" facts={KENTEI_FACTS}
              afterOrder={({ url }, done) => (
                <section className="ct-card">
                  <h1>お支払いへ進みます</h1>
                  <p>カード番号は、Stripeの画面で入れてもらいます。YOGA AIには届きません。</p>
                  <div className="ct-row">
                    <button type="button" onClick={done}>戻る</button>
                    {isCheckout(url) ? <button type="button" className="ct-main" onClick={() => window.location.assign(url)}>支払いの画面を開く</button> : <p className="ct-note">試験用の設定のため、支払いの画面は開きません。</p>}
                  </div>
                </section>
              )}
            />
          </>
        ))}
    </main>
  );
}
