import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { ExamJourney } from './ExamJourney';
import { NumberCheck } from './NumberCheck';
import { Landing } from './Landing';
import { certificationCall, isCheckout } from './client';
import { LegalLinks, LegalPage, type LegalPageId } from './LegalPage';
import { examFacts, landingFacts, type SaleInfo } from './saleInfo';
import './certification.css';

/*
  2026-12-26: 呼吸検定の本物の画面。募集 → 申込 → 支払い（Stripe）→ 受験 → 合格証。
  VITE_KENTEI を設定したときだけ出る。設定していない本番では、アドレスを開いても出ない。
*/
type View = 'landing' | 'journey' | 'number' | LegalPageId;
const PAGES: readonly string[] = ['number', 'terms', 'refund', 'tokusho'];

export function Kentei() {
  const query = new URLSearchParams(window.location.search);
  const back = query.get('exam');
  const first = query.get('page') ?? '';
  const [view, setView] = useState<View>(back ? 'journey' : PAGES.includes(first) ? first as View : 'landing');
  const [user, setUser] = useState<{ id: string; email?: string } | null | undefined>(undefined);
  const [info, setInfo] = useState<SaleInfo | 'error' | null>(null);
  const [thanks, setThanks] = useState(false);
  const [waiting, setWaiting] = useState(back === 'paid');
  const [late, setLate] = useState(false);
  const call = useMemo(() => certificationCall(
    import.meta.env.VITE_SUPABASE_URL as string, import.meta.env.VITE_SUPABASE_ANON_KEY as string,
    async () => (await supabase?.auth.getSession())?.data.session?.access_token ?? null,
  ), []);

  // 価格、回数、合格点、規約の文は、全部ここで受け取る。画面には書かない。
  useEffect(() => { void call('legal', { product: 'kentei' }).then((r) => setInfo(r.status === 200 ? r.body as SaleInfo : 'error')); }, [call]);

  useEffect(() => {
    if (!supabase) { setUser(null); return undefined; }
    void supabase.auth.getSession().then(({ data }) => setUser(data.session?.user ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setUser(s?.user ?? null));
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
        if (r.status === 200 && ((s.left ?? 0) > 0 || s.open)) { setThanks(true); break; }
        if (i === 14) setLate(true);
        await new Promise((done) => { setTimeout(done, 2000); });
      }
      if (stop) return;
      window.history.replaceState(null, '', '/?entry=kentei');
      setWaiting(false);
    })();
    return () => { stop = true; };
  }, [waiting, user, call]);

  const open = (v: View) => { setView(v); window.scrollTo(0, 0); window.history.replaceState(null, '', PAGES.includes(v) ? `/?entry=kentei&page=${v}` : '/?entry=kentei'); };
  const tab = (v: View, label: string) => <button type="button" aria-pressed={view === v} onClick={() => open(v)}>{label}</button>;
  if (info === null) return <main className="ct"><p role="status">読み込んでいます。</p></main>;
  if (info === 'error') return <main className="ct"><p className="ct-error" role="alert">ページの内容を読み込めませんでした。少し待ってから、もう一度開いてください。</p></main>;
  const doc = info.docs.find((d) => d.id === view);
  return (
    <main className="ct">
      <nav className="ct-tabs ct-tabs3" aria-label="呼吸検定">{tab('landing', '検定について')}{tab('journey', '申込・受験')}{tab('number', '合格番号の確認')}</nav>
      {view === 'landing' && <Landing open={info.open} facts={landingFacts(info.facts)} onLegal={open} onApply={() => open('journey')} onTextbook={() => window.location.assign('/?entry=textbook')} />}
      {view === 'number' && <NumberCheck call={call} />}
      {doc && <LegalPage doc={doc} onOpen={open} />}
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
              key={user.id} call={call} track="kentei" title={info.facts.title} facts={examFacts(info.facts)} account={user.email} thanks={thanks} onLegal={open}
              afterOrder={({ url }, done) => <ToCheckout url={url} onBack={() => done()} />}
            />
          </>
        ))}
      {view !== 'landing' && <LegalLinks onOpen={open} />}
    </main>
  );
}

/** 最後の確認のあと、続けてStripeの画面を開く。間に別の確認をはさまない。 */
function ToCheckout({ url, onBack }: { url: string; onBack: () => void }) {
  const ok = isCheckout(url);
  useEffect(() => { if (ok) window.location.assign(url); }, [ok, url]);
  return (
    <section className="ct-card">
      <h1>Stripeの支払い画面を開いています</h1>
      <div className="ct-row">
        {ok ? <a href={url}>開かないときは、ここを押してください</a> : <p className="ct-note">試験用の設定のため、支払いの画面は開きません。</p>}
        <button type="button" onClick={onBack}>戻る</button>
      </div>
    </section>
  );
}
