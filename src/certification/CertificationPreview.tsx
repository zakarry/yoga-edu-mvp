import { useEffect, useMemo, useState } from 'react';
import './certification.css';
import {
  issueCredential, publicResult, readQuestion, saveAnswer, startAttempt, submitAttempt, verifyCredential,
  type Attempt, type PublicQuestion, type PublicResult, type Track, type Verification,
} from '../../supabase/functions/_shared/certification';
import { DEMO_POLICIES, demoEnv, demoStore } from './demoServer';

const NAME: Record<Track, string> = { kentei: '呼吸検定', manager: '呼吸マネージャー' };
const ME = 'demo-candidate';
const STATUS = { valid: '有効です', expired: '期限が切れています', revoked: '取り消されています', not_found: 'この番号は見つかりません' } as const;

function Verify({ check, initial }: { check: (n: string) => Promise<Verification>; initial: string }) {
  const [number, setNumber] = useState(initial);
  const [found, setFound] = useState<Verification | null>(null);
  useEffect(() => { setNumber(initial); setFound(null); }, [initial]);
  return (
    <section className="ct-card">
      <h2>認定番号を確かめる</h2>
      <p>認定証を見せられた人が、番号が本物かを確かめる画面です。名前や点数は出ません。番号が有効でも、見せた人が本人だという証明にはなりません。</p>
      <form className="ct-verify" onSubmit={(e) => { e.preventDefault(); void check(number).then(setFound); }}>
        <label>認定番号<input value={number} onChange={(e) => setNumber(e.target.value)} placeholder="BK-XXXXX-XXXXX" autoComplete="off" /></label>
        <button type="submit" className="ct-main">確かめる</button>
      </form>
      <div role="status">
        {found && (
          <p className="ct-found" data-status={found.status}>
            <b>{STATUS[found.status]}</b>
            {found.status !== 'not_found' && <span>{NAME[found.track]}／発行日 {found.issuedOn}／{found.expiresOn ? `期限 ${found.expiresOn}` : '期限なし'}</span>}
          </p>
        )}
      </div>
    </section>
  );
}

export function CertificationPreview() {
  const store = useMemo(() => {
    const s = demoStore();
    // 見本の受験者に、受験権を渡しておく。本番では、申込と決済と本人確認が済んだときにサーバーが書く。
    for (const t of ['kentei', 'manager'] as const) s.entitlements.set(`${ME}/${t}`, { id: `demo-${t}`, candidateId: ME, track: t, maxAttempts: 20, expiresAt: Date.now() + 86_400_000 });
    return s;
  }, []);
  const env = useMemo(() => demoEnv(store), [store]);
  const [track, setTrack] = useState<Track>('kentei');
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [index, setIndex] = useState(0);
  const [question, setQuestion] = useState<PublicQuestion | null>(null);
  const [answered, setAnswered] = useState<ReadonlySet<number>>(new Set());
  const [result, setResult] = useState<PublicResult | null>(null);
  const [number, setNumber] = useState('');
  const [left, setLeft] = useState(0);
  const [error, setError] = useState('');
  const policy = DEMO_POLICIES[track];
  const total = Object.values(policy.blueprint).reduce((n, x) => n + x, 0);

  const run = async (work: () => Promise<void>) => {
    setError('');
    try { await work(); } catch (e) { setError(e instanceof Error ? e.message : 'うまくいきませんでした。'); }
  };
  const show = async (a: Attempt, i: number) => { setQuestion(await readQuestion(env, a.id, ME, i)); setIndex(i); };
  const begin = () => run(async () => {
    const a = await startAttempt(env, ME, track);
    setAttempt(a); setResult(null); setNumber('');
    setAnswered(new Set(a.items.flatMap((x, i) => (x.picked === null ? [] : [i]))));
    setLeft(Math.ceil((a.endsAt - Date.now()) / 1000));
    await show(a, 0);
  });
  const submit = (a: Attempt) => run(async () => { setResult(publicResult(await submitAttempt(env, a.id, ME))); setQuestion(null); });
  const reset = () => { setAttempt(null); setQuestion(null); setResult(null); setNumber(''); setError(''); };

  useEffect(() => {
    if (!attempt || result) return undefined;
    const id = window.setInterval(() => {
      const s = Math.ceil((attempt.endsAt - Date.now()) / 1000);
      setLeft(Math.max(0, s));
      if (s <= 0) { window.clearInterval(id); void submit(attempt); }
    }, 500);
    return () => window.clearInterval(id);
    // submit は毎回作り直されるが、使うのは attempt だけ。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, result]);

  return (
    <main className="ct">
      <p className="ct-draft">確認用の見本です。問題は足し算で、条件は仮のものです。答えや結果は、画面を閉じると消えます。</p>
      <h1>試験から認定までの流れ</h1>
      <div className="ct-tabs" role="group" aria-label="資格">
        {(['kentei', 'manager'] as const).map((t) => (
          <button key={t} type="button" aria-pressed={track === t} disabled={question !== null} onClick={() => { setTrack(t); reset(); }}>{NAME[t]}</button>
        ))}
      </div>
      {error && <p className="ct-error" role="alert">{error}</p>}

      {!question && !result && (
        <section className="ct-card">
          <h2>{NAME[track]}の試験</h2>
          <dl className="ct-facts">
            <div><dt>問題数</dt><dd>{total}問</dd></div>
            <div><dt>時間</dt><dd>{policy.minutes}分</dd></div>
            <div><dt>合格</dt><dd>{Math.ceil(total * policy.passRate)}問以上</dd></div>
            <div><dt>安全の問題</dt><dd>{policy.blueprint[policy.safety.field]}問中{policy.safety.min}問以上</dd></div>
            <div><dt>必ず正解する問題</dt><dd>{policy.criticalCount}問（救急・中止の判断）</dd></div>
            <div><dt>実技の審査</dt><dd>{policy.needsReview ? 'あり' : 'なし'}</dd></div>
            <div><dt>認定の期限</dt><dd>{policy.validMonths ? `${policy.validMonths / 12}年` : 'なし'}</dd></div>
          </dl>
          <p>途中で画面を離れても、同じ問題の続きから再開できます。時間は止まりません。</p>
          <button type="button" className="ct-main" onClick={begin}>{attempt ? '続きから再開する' : '試験を始める'}</button>
        </section>
      )}

      {attempt && question && (
        <section className="ct-card">
          <p className="ct-time"><span>{question.number} / {question.total}問</span><span>残り {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span></p>
          <h2>{question.text}</h2>
          <div className="ct-choices">
            {question.choices.map((c, i) => (
              <button key={i} type="button" aria-pressed={question.picked === i} onClick={() => run(async () => { await saveAnswer(env, attempt.id, ME, index, i); setAnswered(new Set(answered).add(index)); await show(attempt, index); })}>{c}</button>
            ))}
          </div>
          <div className="ct-row">
            <button type="button" disabled={index === 0} onClick={() => run(() => show(attempt, index - 1))}>前へ</button>
            {index < question.total - 1
              ? <button type="button" className="ct-main" onClick={() => run(() => show(attempt, index + 1))}>次へ</button>
              : <button type="button" className="ct-main" onClick={() => submit(attempt)}>提出する</button>}
          </div>
          <p className="ct-note">{answered.size === question.total ? '全部に答えました。' : `まだ答えていない問題が${question.total - answered.size}問あります。`}</p>
          <button type="button" className="ct-link" onClick={() => setQuestion(null)}>中断する</button>
        </section>
      )}

      {attempt && result && (
        <section className="ct-card">
          <h2>{result.passed ? '合格です' : '今回は、合格に届きませんでした'}</h2>
          <dl className="ct-facts">
            <div><dt>全体</dt><dd>{result.correct} / {result.total}問</dd></div>
            {result.groups.map((g) => <div key={g.name}><dt>{g.name}</dt><dd>{g.correct} / {g.total}問</dd></div>)}
          </dl>
          {result.safetyReview && <p><b>救急や中止の判断を問う問題に、間違いがありました。</b>全体の点数にかかわらず、この問題は正解が必要です。教科書の「すぐ119番へ」を読み返してください。</p>}
          <p>どの問題を間違えたかは出しません。次に受ける人へ問題が伝わるのを防ぐためです。</p>
          {result.passed && !number && (
            <div className="ct-row">
              {policy.needsReview && <button type="button" onClick={() => { store.reviews.set(attempt.id, { attemptId: attempt.id, decision: 'approved', reviewerId: 'demo-reviewer', at: Date.now() }); setError(''); }}>（見本）審査を合格にする</button>}
              <button type="button" className="ct-main" onClick={() => run(async () => { setNumber((await issueCredential(env, attempt.id, ME)).number); })}>認定証を受け取る</button>
            </div>
          )}
          {number && (
            <div className="ct-certificate">
              <p>認定証（見本）</p><strong>{NAME[track]}</strong>
              <p>認定番号</p><b>{number}</b>
              <small>全日本ヨガ連盟が認定する民間の資格です。医療資格や国家資格ではありません。</small>
            </div>
          )}
          <button type="button" className="ct-link" onClick={reset}>最初に戻る</button>
        </section>
      )}
      <Verify check={(n) => verifyCredential(env, n)} initial={number} />
    </main>
  );
}
