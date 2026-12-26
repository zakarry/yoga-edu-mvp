import { useMemo, useState } from 'react';
import { addMonths } from '../../supabase/functions/_shared/certification';
import {
  beginSubmission, decide, nextRecognition, outcomeOf, publicStanding, scoreSubmission, standing, submitVideo,
  type Facts, type PracticalEnv, type Submission,
} from '../../supabase/functions/_shared/practical';
import { DEMO_ACTIVITY, DEMO_RUBRIC, SAFETY_ERRORS, demoPractical } from './demoPractical';
import { demoEnv, demoStore } from './demoServer';

const ME = 'demo-candidate';
const DAY = 86_400_000;
const START = Object.fromEntries(DEMO_RUBRIC.items.map((i) => [i.key, Math.ceil(i.max * 0.8)])) as Record<string, number>;

export function PracticalPreview() {
  const clock = useMemo(() => ({ ahead: 0 }), []);
  const env = useMemo((): PracticalEnv => {
    const certs = demoStore();
    // 見本の受験者は、筆記に合格したところから始める。
    void certs.saveAttempt({ id: 'written', candidateId: ME, track: 'manager', policyVersion: 'demo-1', entitlementId: 'demo', revision: 1, startedAt: 0, endsAt: 1, submittedAt: 1, items: [], voided: null, history: [], result: { correct: 55, total: 60, safetyCorrect: 15, overallOk: true, safetyOk: true, criticalOk: true, passed: true, byField: {} } }, null);
    return { ...demoEnv(certs), practical: demoPractical(), now: () => Date.now() + clock.ahead };
  }, [clock]);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [member, setMember] = useState(true);
  const [education, setEducation] = useState(false);
  const [recognition, setRecognition] = useState<Facts['recognition']>(null);
  const [scores, setScores] = useState(START);
  const [errors, setErrors] = useState<string[]>([]);
  const [improve, setImprove] = useState('');
  const [message, setMessage] = useState('');
  const [, redraw] = useState(0);

  const run = async (work: () => Promise<unknown>) => {
    setMessage('');
    try { await work(); } catch (e) { setMessage(e instanceof Error ? e.message : 'うまくいきませんでした。'); }
    setSubs(await env.practical.submissions(ME, 'manager'));
  };
  const facts: Facts = {
    writtenPassed: true, needsPractical: true, submissions: subs, activity: DEMO_ACTIVITY, recognition, educationDone: education, revoked: null,
    membership: member ? { state: 'active', paidMonths: 6, paidThrough: env.now() + 20 * DAY } : { state: 'ended', paidMonths: 6, paidThrough: null },
  };
  const s = standing(facts, env.now());
  const pub = publicStanding(s);
  const last = subs[subs.length - 1];
  const review = last?.video && !last.decision ? last : null;
  const ready = last && !last.video ? last : null;
  const total = Object.values(scores).reduce((n, x) => n + x, 0);
  const next = nextRecognition(facts, env.now(), addMonths);
  const day = (t: number) => new Date(t).toLocaleDateString('ja-JP');

  return (
    <>
      <section className="ct-card">
        <h2>呼吸マネージャーの今の状態</h2>
        <p className="ct-price"><b>{s.status}</b></p>
        <p role="status">{s.next}</p>
        <dl className="ct-facts">
          <div><dt>合格した事実</dt><dd>{s.passed ? 'あり（消えません）' : 'まだ'}</dd></div>
          <div><dt>先生検索への掲載</dt><dd>{s.active ? 'できます' : 'できません'}</dd></div>
          <div><dt>確認ページの表示</dt><dd>{pub.activity}</dd></div>
          <div><dt>次の更新の日</dt><dd>{recognition ? day(recognition.until) : 'まだ'}</dd></div>
        </dl>
        {next && <button type="button" className="ct-main" onClick={() => { setRecognition(next); setEducation(false); }}>{recognition ? '更新する' : '活動の認定を始める'}</button>}
        <div className="ct-demo">
          <b>見本の操作（今日：{day(env.now())}）</b>
          <button type="button" onClick={() => setMember(!member)}>{member ? '正会員を退会する' : '正会員に戻る'}</button>
          <button type="button" onClick={() => setEducation(true)} disabled={education}>{education ? '継続教育は終わりました' : '継続教育を終える'}</button>
          {recognition && <button type="button" onClick={() => { clock.ahead = recognition.until - 30 * DAY - Date.now(); redraw((n) => n + 1); }}>更新の30日前まで進める</button>}
          {recognition && <button type="button" onClick={() => { clock.ahead = recognition.until - Date.now(); redraw((n) => n + 1); }}>期限の日まで進める</button>}
        </div>
      </section>
      {message && <p className="ct-error" role="alert">{message}</p>}

      {!s.passed && !review && (
        <section className="ct-card">
          <h2>実技の動画を出す</h2>
          <p>5分から8分の動画で、説明、アーサナ、呼吸法の案内、不調を訴えた人への対応、瞑想への移行を見ます。</p>
          {last?.decision && <div className="ct-review"><h3>前回の結果：{last.decision.total}点、再提出</h3><ul>{[...last.decision.safetyErrors.map((e) => `安全の誤り：${e}`), ...last.decision.improve].filter(Boolean).map((x) => <li key={x}>{x}</li>)}</ul></div>}
          {ready ? (
            <>
              <p>動画のはじめに、名前と、次の言葉を読んでください。前に撮った動画の使い回しを防ぐためです。</p>
              <p className="ct-phrase">{ready.phrase}</p>
              <button type="button" className="ct-main" onClick={() => run(() => submitVideo(env, ready.id, ME, { path: 'demo', sha256: `demo-${ready.id}`, seconds: 400, consent: true }))}>（見本）動画を出したことにする</button>
            </>
          ) : <button type="button" className="ct-main" onClick={() => run(() => beginSubmission(env, ME, 'manager'))}>提出を準備する</button>}
        </section>
      )}

      {review && (
        <section className="ct-card">
          <h2>審査員の採点</h2>
          <div className="ct-scores">
            {DEMO_RUBRIC.items.map((i) => (
              <label key={i.key}><span>{i.label}</span><span><input type="number" inputMode="numeric" min={0} max={i.max} value={scores[i.key]} onChange={(e) => setScores({ ...scores, [i.key]: Number(e.target.value) })} /> / {i.max}</span></label>
            ))}
          </div>
          <fieldset className="ct-errors"><legend>重大な安全上の誤り（1つでもあれば再提出）</legend>
            {SAFETY_ERRORS.map((x) => <label key={x}><input type="checkbox" checked={errors.includes(x)} onChange={(e) => setErrors(e.target.checked ? [...errors, x] : errors.filter((y) => y !== x))} />{x}</label>)}
          </fieldset>
          <label className="ct-improve">直してほしいところ<textarea rows={2} value={improve} onChange={(e) => setImprove(e.target.value)} /></label>
          <p><b>{total}点 / 100点</b>　{outcomeOf(DEMO_RUBRIC, { scores, safetyErrors: errors, phraseSaid: true }) === 'passed' ? '合格の基準に届いています。' : `合格は${DEMO_RUBRIC.pass}点以上で、安全の誤りが無いことです。`}</p>
          <button type="button" className="ct-main" onClick={() => run(async () => {
            await scoreSubmission(env, review.id, 'reviewer-1', { scores, safetyErrors: errors, improve: [improve], phraseSaid: true });
            await decide(env, review.id, 'demo-federation');
            setErrors([]); setImprove('');
          })}>採点を出し、連盟が結果を決める</button>
        </section>
      )}
    </>
  );
}
