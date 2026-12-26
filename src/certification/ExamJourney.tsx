import { useCallback, useEffect, useState, type ReactNode } from 'react';

/*
  受験する人の画面（申込 → 最後の確認 → 支払い → 試験 → 結果 → 合格証）。
  サーバーの窓口（certificationApi.ts）にだけ頼む。採点の決まり・正答・制度の中身は、ここには無い。
  本番では call を通信に差し替えるだけで、同じ画面が動く。
*/

export type Call = (action: string, body?: Record<string, unknown>) => Promise<{ status: number; body: unknown }>;

type Quote = { product: string; name: string; amount: number; general: number; member: boolean; memberAmount: number | null; attempts: number; days: number };
type Status = { left: number; until: number | null; reason: string | null; open: boolean; passed: string | null };
type Started = { attempt: string; total: number; endsAt: number; now: number; answered: number[] };
type Question = { number: number; total: number; text: string; choices: string[]; picked: number | null };
type Result = { passed: boolean; correct: number; total: number; overallOk: boolean; safetyOk: boolean; criticalOk: boolean; groups: { name: string; correct: number; total: number }[]; review: { field: string; pages: { label: string; href: string }[] }[] };
type Certificate = { number: string; name: string; certifier: string; issuedAt: number };

const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;
const day = (t: number) => new Date(t).toLocaleDateString('ja-JP', { timeZone: 'Asia/Tokyo' });

export function ExamJourney({ call, track, title, facts, afterOrder, helper }: {
  call: Call; track: string; title: string; facts: [string, string][];
  /** 支払いの画面へ進む。見本では、模擬の支払いを出す。 */
  afterOrder: (o: { order: string; url: string }, done: () => void) => ReactNode;
  helper?: (attempt: string, refresh: () => Promise<void>) => ReactNode;
}) {
  const [quote, setQuote] = useState<Quote | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [confirm, setConfirm] = useState(false);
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
      const [q, s] = await Promise.all([ask<Quote>('quote', { product: track }), ask<Status>('status', { track })]);
      setQuote(q); setStatus(s);
    } catch (e) { setError(e instanceof Error ? e.message : '読み込めませんでした。'); }
  }, [ask, track]);
  useEffect(() => { void load(); }, [load]);

  const show = async (e: Started, index: number) => setQuestion(await ask<Question>('question', { attempt: e.attempt, index }));
  const begin = () => run(async () => {
    const e = await ask<Started>('start', { track });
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

  return (
    <>
      {error && <p className="ct-error" role="alert">{error}</p>}

      {!exam && !confirm && !paying && (
        <section className="ct-card">
          <h1>{title}</h1>
          <dl className="ct-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {status.passed ? (
            <>
              <p><b>合格しています。</b></p>
              <button type="button" className="ct-main" disabled={busy} onClick={() => run(async () => setCertificate(await ask<Certificate>('certificate', { attempt: status.passed })))}>合格証を見る</button>
            </>
          ) : canTake ? (
            <>
              <p>{status.open ? '途中の試験があります。時間は進んでいます。' : `あと${status.left}回受けられます。${status.until ? `${day(status.until)}まで受けられます。` : ''}`}</p>
              <p>始めると、時間は止まりません。通信が切れても、答えは残り、続きから受けられます。</p>
              <button type="button" className="ct-main" disabled={busy} onClick={begin}>{status.open ? '続きから受ける' : '試験を始める'}</button>
            </>
          ) : (
            <>
              <p className="ct-price"><b>{yen(quote.amount)}</b>（税込）{quote.member && <span>正会員の価格。一般は{yen(quote.general)}</span>}</p>
              {status.reason === 'used' && <p>受けられる回数を使い終わりました。</p>}
              {status.reason === 'expired' && <p>受けられる期限が過ぎました。もう一度申し込むと受けられます。</p>}
              <button type="button" className="ct-main" onClick={() => setConfirm(true)}>申込の内容を確かめる</button>
            </>
          )}
        </section>
      )}

      {confirm && (
        <section className="ct-card">
          <h1>申込の最後の確認</h1>
          <table className="ct-table"><tbody>
            <tr><th scope="row">商品と回数</th><td>{quote.name}<small>{quote.days}日のあいだに{quote.attempts}回まで</small></td></tr>
            <tr><th scope="row">お支払いの額</th><td>{yen(quote.amount)}（税込）<small>ほかにかかる費用はありません</small></td></tr>
            <tr><th scope="row">お支払いの時期と方法</th><td>申込のとき<small>クレジットカード</small></td></tr>
            <tr><th scope="row">受けられる時期</th><td>お支払いのあと、すぐ</td></tr>
            <tr><th scope="row">申込の期限</th><td>ありません</td></tr>
            <tr><th scope="row">取り消しと返金</th><td><em>条件は検討中です</em></td></tr>
          </tbody></table>
          <p>2回目と3回目の受験に、追加の費用はかかりません。</p>
          <div className="ct-row">
            <button type="button" onClick={() => setConfirm(false)}>戻る</button>
            <button type="button" className="ct-main" disabled={busy} onClick={() => run(async () => {
              const o = await ask<{ changed?: boolean; order: string; url: string }>('order', { product: quote.product, shownAmount: quote.amount });
              if (o.changed) { await load(); throw new Error('お支払いの額が変わりました。もう一度、内容を確かめてください。'); }
              setConfirm(false); setPaying(o);
            })}>申し込んで、支払いへ進む</button>
          </div>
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

      {result && !certificate && (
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
            {result.passed && <button type="button" className="ct-main" disabled={busy} onClick={() => run(async () => setCertificate(await ask<Certificate>('certificate', { attempt: exam!.attempt })))}>合格証を見る</button>}
            <button type="button" onClick={() => { setExam(null); setResult(null); }}>最初の画面へ</button>
          </div>
        </section>
      )}

      {certificate && (
        <section className="ct-card">
          <div className="ct-certificate">
            <p>合格証</p><strong>{certificate.name}</strong>
            <p>合格番号</p><b>{certificate.number}</b>
            <p>{day(certificate.issuedAt)}　{certificate.certifier}</p>
            <small>民間の資格です。医療資格や国家資格ではありません。</small>
          </div>
          <div className="ct-row ct-noprint">
            <button type="button" className="ct-main" onClick={() => window.print()}>印刷する・PDFにする</button>
            <button type="button" onClick={() => { setCertificate(null); setExam(null); setResult(null); }}>最初の画面へ</button>
          </div>
        </section>
      )}
    </>
  );
}
