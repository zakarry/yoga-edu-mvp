import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { TERMS } from '../../supabase/functions/_shared/certificationTerms';
import { CertificateSheet, type Certificate } from './CertificateSheet';

/*
  受験する人の画面（申込 → 最後の確認 → 支払い → 試験 → 結果 → 合格証）。
  サーバーの窓口（certificationApi.ts）にだけ頼む。採点の決まり・正答・制度の中身は、ここには無い。
  本番では call を通信に差し替えるだけで、同じ画面が動く。
*/

export type Call = (action: string, body?: Record<string, unknown>) => Promise<{ status: number; body: unknown }>;

type Quote = { seller: string; certifier: string; product: string; name: string; amount: number; general: number; member: boolean; memberAmount: number | null; memberReason: string; memberMonths: number | null; attempts: number; days: number; terms: typeof TERMS };
type Status = { left: number; until: number | null; reason: string | null; open: boolean; passed: string | null; supplement: number; name: string | null };
type Paid = { id: string; name: string; amount: number; status: string; paidAt: number; refunding: boolean; canCancel: boolean };
type Started = { attempt: string; total: number; endsAt: number; now: number; answered: number[] };
type Question = { number: number; total: number; text: string; choices: string[]; picked: number | null };
type Result = { passed: boolean; correct: number; total: number; overallOk: boolean; safetyOk: boolean; criticalOk: boolean; groups: { name: string; correct: number; total: number }[]; review: { field: string; pages: { label: string; href: string }[] }[] };

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;
const day = (t: number) => new Date(t).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' });

const WHY: Record<string, string> = {
  not_member: '正会員の割引を使うには、会員番号の確認が必要です。',
  not_paid_yet: '正会員の割引は、会費の支払いを確認できてから使えます。無料の月だけでは使えません。',
  expired: '正会員の確認の期限が過ぎています。もう一度、確認を申し込んでください。',
  used: '正会員の割引は、もう使っています（同じ検定で1人1回）。',
};

/** 取り消しと返金の条件。申込の前と、試験を始める直前に、同じ文を出す。 */
function Terms({ terms }: { terms: Quote['terms'] }) {
  return (
    <div className="ct-terms">
      <h3>取り消しと返金</h3>
      <dl>{terms.items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <p>{terms.start}</p>
      <p>{terms.law}</p>
      <p className="ct-note">この条件は案です。正式な規約は、別に決めます。</p>
    </div>
  );
}

export function ExamJourney({ call, track, title, facts, afterOrder, helper }: {
  call: Call; track: string; title: string; facts: [string, string][];
  /** 支払いの画面へ進む。見本では、模擬の支払いを出す。 */
  afterOrder: (o: { order: string; url: string }, done: () => void) => ReactNode;
  helper?: (attempt: string, refresh: () => Promise<void>) => ReactNode;
}) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [confirm, setConfirm] = useState<'order' | 'start' | 'cancel' | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [orders, setOrders] = useState<Paid[]>([]);
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [memberNo, setMemberNo] = useState('');
  const [extra, setExtra] = useState<{ left: number; question: Question | null; wrong?: boolean } | null>(null);
  const [paying, setPaying] = useState<{ order: string; url: string } | null>(null);
  const [exam, setExam] = useState<Started | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const [result, setResult] = useState<Result | null>(null);
  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [left, setLeft] = useState(0);
  const [clock, setClock] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const ask = useCallback(async <T,>(action: string, body?: Record<string, unknown>): Promise<T> => {
    const r = await call(action, body);
    if (r.status !== 200) throw new Error((r.body as { error?: string }).error ?? 'うまくいきませんでした。');
    return r.body as T;
  }, [call]);
  const run = async (work: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError('');
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : 'うまくいきませんでした。'); }
    setBusy(false);
  };
  const load = useCallback(async () => {
    try {
      const [q, s, o] = await Promise.all([ask<Quote>('quote', { product: track }), ask<Status>('status', { track }), ask<{ orders: Paid[] }>('orders')]);
      setQuote(q); setStatus(s); setOrders(o.orders);
    } catch (e) { setError(e instanceof Error ? e.message : '読み込めませんでした。'); }
  }, [ask, track]);
  useEffect(() => { void load(); }, [load]);

  const show = async (e: Started, index: number) => setQuestion(await ask<Question>('question', { attempt: e.attempt, index }));
  const begin = () => run(async () => {
    const e = await ask<Started>('start', { track, terms: quote!.terms.version });
    setConfirm(null); setAgreed(false);
    // 残り時間は、サーバーの時計との差で数える（端末の時計がずれていても合う）。
    setClock(e.now - Date.now());
    setLeft(Math.ceil((e.endsAt - e.now) / 1000));
    setExam(e); setResult(null); setCertificate(null); setDone(new Set(e.answered));
    await show(e, e.answered.length < e.total ? [...Array(e.total).keys()].find((i) => !e.answered.includes(i))! : 0);
  });
  const finish = useCallback(async (e: Started) => {
    setResult(await ask<Result>('submit', { attempt: e.attempt }));
    setQuestion(null);
    await load();
  }, [ask, load]);

  useEffect(() => {
    if (!exam || result) return undefined;
    const t = window.setInterval(() => {
      const s = Math.ceil((exam.endsAt - Date.now() - clock) / 1000);
      setLeft(Math.max(0, s));
      if (s <= 0) { window.clearInterval(t); finish(exam).catch(() => setError('結果を受け取れませんでした。画面を開き直してください。')); }
    }, 500);
    return () => window.clearInterval(t);
  }, [exam, result, clock, finish]);

  if (!quote || !status) return error ? <p className="ct-error" role="alert">{error}</p> : <p role="status">読み込んでいます。</p>;
  const canTake = status.open || status.left > 0;
  const go = (to: typeof confirm) => { setConfirm(to); setAgreed(false); setNote(''); };
  const agree = (text: string) => <label className="ct-agree"><input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />{text}</label>;
  const openCertificate = (attempt: string) => run(async () => {
    const s = await ask<Status>('status', { track }); setStatus(s);
    if (s.supplement > 0) { setExtra(await ask('supplement', { attempt })); return; }
    if (s.name) setCertificate(await ask<Certificate>('certificate', { attempt }));
  });
  const passed = status.passed;
  const cancel = orders.find((o) => o.canCancel);

  return (
    <>
      {error && <p className="ct-error" role="alert">{error}</p>}

      {note && <p className="ct-ok" role="status">{note}</p>}
      {!exam && !confirm && !paying && !certificate && !extra && (
        <section className="ct-card">
          <h1>{title}</h1>
          <dl className="ct-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {passed ? (
            <>
              <p><b>合格しています。</b></p>
              {status.supplement > 0 && <p>試験の問題に誤りが見つかりました。得点は不利にならないように直しました。合格証の前に、安全の確認を{status.supplement}問だけ行います。費用はかかりません。</p>}
              {!status.name && status.supplement === 0 ? (
                <form className="ct-verify" onSubmit={(e) => { e.preventDefault(); void run(async () => { await ask('name', { name }); await load(); setCertificate(await ask<Certificate>('certificate', { attempt: passed })); }); }}>
                  <label>合格証に入れる氏名<input value={name} maxLength={40} autoComplete="name" required onChange={(e) => setName(e.target.value)} /></label>
                  <button type="submit" className="ct-main" disabled={busy}>この氏名で合格証を作る</button>
                  <p className="ct-note">合格証を作ったあとは、自分では変えられません。番号の照会では、氏名は出ません。</p>
                </form>
              ) : <button type="button" className="ct-main" disabled={busy} onClick={() => openCertificate(passed)}>{status.supplement > 0 ? '安全の確認へ進む' : '合格証を見る'}</button>}
            </>
          ) : canTake ? (
            <>
              <p>{status.open ? '途中の試験があります。時間は進んでいます。' : `あと${status.left}回受けられます。${status.until ? `${day(status.until)}まで受けられます。` : ''}`}</p>
              <button type="button" className="ct-main" disabled={busy} onClick={() => (status.open ? void begin() : go('start'))}>{status.open ? '続きから受ける' : '試験の説明へ進む'}</button>
              {cancel && <p><button type="button" className="ct-link" onClick={() => go('cancel')}>申込を取り消す</button></p>}
            </>
          ) : (
            <>
              <p className="ct-price"><b>{yen(quote.amount)}</b>（税込）{quote.member ? <span>正会員の価格。一般は{yen(quote.general)}</span> : quote.memberAmount !== null && <span>正会員は{yen(quote.memberAmount)}</span>}</p>
              {status.reason === 'used' && <p>受けられる回数を使い終わりました。</p>}
              {status.reason === 'expired' && <p>受けられる期限が過ぎました。もう一度申し込むと受けられます。</p>}
              <button type="button" className="ct-main" onClick={() => go('order')}>申込の内容を確かめる</button>
              {!quote.member && WHY[quote.memberReason] && (
                <details className="ct-more">
                  <summary>正会員の割引について</summary>
                  <p>{WHY[quote.memberReason]}</p>
                  {quote.memberMonths !== null && quote.memberReason !== 'used' && (
                    <form className="ct-verify" onSubmit={(e) => { e.preventDefault(); void run(async () => { await ask('member.ask', { memberNo }); setMemberNo(''); setNote('確認を受け付けました。連盟が確かめると、ここに正会員の価格が出ます。'); }); }}>
                      <label>会員番号<input value={memberNo} maxLength={40} autoComplete="off" required onChange={(e) => setMemberNo(e.target.value)} /></label>
                      <button type="submit" disabled={busy}>確認を申し込む</button>
                      <p className="ct-note">会費{quote.memberMonths}か月分の支払いを、連盟が確かめます。会員番号は、確認が終わると消します。</p>
                    </form>
                  )}
                </details>
              )}
            </>
          )}
          {orders.some((o) => o.refunding) && <p className="ct-ok">返金の手続き中です。カード会社によって、戻るまで日数がかかります。</p>}
        </section>
      )}

      {confirm === 'order' && (
        <section className="ct-card">
          <h1>申込の最後の確認</h1>
          <table className="ct-table"><tbody>
            <tr><th scope="row">商品と回数</th><td>{quote.name}<small>{quote.days}日のあいだに{quote.attempts}回まで</small></td></tr>
            <tr><th scope="row">販売者</th><td>{quote.seller}<small>資格の認定：{quote.certifier}</small></td></tr>
            <tr><th scope="row">お支払いの額</th><td>{yen(quote.amount)}（税込）<small>ほかにかかる費用はありません</small></td></tr>
            <tr><th scope="row">お支払いの時期と方法</th><td>申込のとき<small>クレジットカード</small></td></tr>
            <tr><th scope="row">受けられる時期</th><td>お支払いのあと、すぐ</td></tr>
            <tr><th scope="row">申込の期限</th><td>ありません</td></tr>
          </tbody></table>
          <p>2回目と3回目の受験に、追加の費用はかかりません。</p>
          <Terms terms={quote.terms} />
          {agree('取り消しと返金の条件を確かめました')}
          <div className="ct-row">
            <button type="button" onClick={() => go(null)}>戻る</button>
            <button type="button" className="ct-main" disabled={busy || !agreed} onClick={() => run(async () => {
              const o = await ask<{ changed?: boolean; order: string; url: string }>('order', { product: quote.product, shownAmount: quote.amount, terms: quote.terms.version });
              if (o.changed) { await load(); throw new Error('お支払いの額が変わりました。もう一度、内容を確かめてください。'); }
              go(null); setPaying(o);
            })}>申し込んで、支払いへ進む</button>
          </div>
        </section>
      )}

      {confirm === 'start' && (
        <section className="ct-card">
          <h1>試験を始める前に</h1>
          <ul className="ct-list">
            <li>始めると、時間は止まりません。</li>
            <li>通信が切れても答えは残り、残り時間の中で、続きから受けられます。</li>
            <li>この画面を見ただけでは、まだ始まりません。</li>
          </ul>
          <Terms terms={quote.terms} />
          {agree('始めたあとは、自分の都合では返金されないことを確かめました')}
          <div className="ct-row">
            <button type="button" onClick={() => go(null)}>戻る</button>
            <button type="button" className="ct-main" disabled={busy || !agreed} onClick={begin}>試験を開始する</button>
          </div>
        </section>
      )}

      {confirm === 'cancel' && cancel && (
        <section className="ct-card">
          <h1>申込を取り消しますか</h1>
          <p>{cancel.name}　{yen(cancel.amount)}を、全額返金します。取り消すと、試験は受けられなくなります。</p>
          <div className="ct-row">
            <button type="button" onClick={() => go(null)}>取り消さない</button>
            <button type="button" className="ct-main" disabled={busy} onClick={() => run(async () => { await ask('cancel', { order: cancel.id }); go(null); setNote('取り消しを受け付けました。'); await load(); })}>取り消して、返金を受ける</button>
          </div>
        </section>
      )}

      {extra && passed && (
        <section className="ct-card">
          <h1>安全の確認</h1>
          {extra.wrong && <p className="ct-error" role="alert">答えが違いました。教科書の安全のページを読んでから、次の問題に答えてください。</p>}
          {extra.question ? (
            <>
              <h2>{extra.question.text}</h2>
              <div className="ct-choices">{extra.question.choices.map((c, i) => (
                <button key={`${extra.question!.text}${i}`} type="button" disabled={busy} onClick={() => run(async () => {
                  const r = await ask<{ right: boolean; left: number }>('supplement.answer', { attempt: passed, choice: i });
                  setExtra({ ...await ask<{ left: number; question: Question | null }>('supplement', { attempt: passed }), wrong: !r.right });
                  await load();
                })}>{c}</button>
              ))}</div>
            </>
          ) : <><p>確認が終わりました。合格証を作れます。</p><button type="button" className="ct-main" onClick={() => { setExtra(null); setExam(null); setResult(null); }}>次へ</button></>}
        </section>
      )}

      {paying && afterOrder(paying, () => { setPaying(null); void load(); })}

      {exam && question && (
        <section className="ct-card">
          <p className="ct-time"><span>{question.number} / {question.total}問</span><span>残り {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></p>
          <h2>{question.text}</h2>
          <div className="ct-choices">
            {question.choices.map((c, i) => (
              <button key={i} type="button" aria-pressed={question.picked === i} disabled={busy} onClick={() => run(async () => {
                await ask('answer', { attempt: exam.attempt, index: question.number - 1, choice: i });
                setQuestion({ ...question, picked: i }); setDone(new Set(done).add(question.number - 1));
              })}>{c}</button>
            ))}
          </div>
          <div className="ct-row">
            <button type="button" disabled={busy || question.number === 1} onClick={() => run(() => show(exam, question.number - 2))}>前へ</button>
            {question.number < question.total && <button type="button" className="ct-main" disabled={busy} onClick={() => run(() => show(exam, question.number))}>次へ</button>}
          </div>
          <nav className="ct-map" aria-label="問題の一覧">
            {Array.from({ length: question.total }, (_, i) => (
              <button key={i} type="button" disabled={busy} data-done={done.has(i) || undefined} aria-current={question.number === i + 1 || undefined} aria-label={`${i + 1}問目${done.has(i) ? '（答えた）' : '（まだ）'}`} onClick={() => run(() => show(exam, i))}>{i + 1}</button>
            ))}
          </nav>
          <p className="ct-note">{done.size === question.total ? '全部に答えました。' : `まだ答えていない問題が${question.total - done.size}問あります。`}</p>
          <button type="button" className={done.size === question.total ? 'ct-main' : undefined} disabled={busy} onClick={() => run(() => finish(exam))}>{done.size === question.total ? '提出する' : '途中のまま提出する'}</button>
          {helper?.(exam.attempt, async () => { setDone(new Set(Array(question.total).keys())); await show(exam, question.total - 1); })}
        </section>
      )}

      {result && !certificate && !extra && (
        <section className="ct-card">
          <h1>{result.passed ? '合格です' : '今回は、合格に届きませんでした'}</h1>
          <dl className="ct-facts">
            <div><dt>全体</dt><dd>{result.correct} / {result.total}問</dd></div>
            {result.groups.map((g) => <div key={g.name}><dt>{g.name}</dt><dd>{g.correct} / {g.total}問</dd></div>)}
          </dl>
          <ul className="ct-verdict">
            <li data-ok={result.overallOk}>全体の合格点</li><li data-ok={result.safetyOk}>安全の分野</li><li data-ok={result.criticalOk}>必ず正解する問題</li>
          </ul>
          {!result.passed && <p>3つともそろうと合格です。</p>}
          {result.review.length > 0 && <div className="ct-review"><h3>復習する分野</h3><ul>{result.review.map((r) => <li key={r.field}><b>{r.field}</b>{r.pages.map((p) => <a key={p.href} href={p.href}>{p.label}</a>)}</li>)}</ul></div>}
          <div className="ct-row">
            {result.passed && <button type="button" className="ct-main" onClick={() => { setExam(null); setResult(null); }}>合格証へ進む</button>}
            {!result.passed && <button type="button" onClick={() => { setExam(null); setResult(null); }}>最初の画面へ</button>}
          </div>
        </section>
      )}

      {certificate && <CertificateSheet certificate={certificate} busy={busy}
        onHide={(on) => run(async () => { await ask('certificate.hide', { number: certificate.number, on }); setCertificate({ ...certificate, hidden: on }); })}
        onForget={() => run(async () => { await ask('certificate.forgetName', { number: certificate.number }); setCertificate({ ...certificate, holder: null }); })}
        onClose={() => { setCertificate(null); setExam(null); setResult(null); }} />}
    </>
  );
}
