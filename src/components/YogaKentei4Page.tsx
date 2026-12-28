import { useEffect, useRef, useState } from 'react';
import { KENTEI4, KENTEI4_STATE, TRIAL_FIELDS, buildTrial, type Kentei4State, type TrialField, type TrialQuestion } from '../lib/yogaKentei4';
import { TopBackLink } from './TopBackLink';

interface Props {
  state?: Kentei4State;
  signedIn: boolean;
  onBackHome: () => void;
  onSignUp: () => void;
  onOpenYogaZukan: () => void;
  onOpenBreathingZukan: () => void;
  onOpenAITeacher: () => void;
  onOpenAsana: () => void;
  onOpenBreath: () => void;
  onOpenMeditation: () => void;
}

/** ヨガ検定4級の案内と、登録なしの腕試し。受付の状況は yogaKentei4.ts で決める。 */
export function YogaKentei4Page(p: Props) {
  const state = p.state ?? KENTEI4_STATE;
  const [quiz, setQuiz] = useState<TrialQuestion[] | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [shown, setShown] = useState(false);
  const top = useRef<HTMLHeadingElement>(null);
  const start = () => { setQuiz(buildTrial()); setPicks([]); setShown(false); };
  const at = shown ? picks.length - 1 : picks.length;
  const done = quiz !== null && !shown && picks.length === quiz.length;
  // 問題が替わったら、その見出しへ移る。読み上げでも次の問題だと分かるように。
  useEffect(() => { if (quiz && !shown) top.current?.focus(); }, [quiz, picks.length, shown]);

  const learn: Record<TrialField, [string, () => void][]> = {
    thought: [['ヨガ図鑑で学ぶ', p.onOpenYogaZukan]],
    asana: [['ヨガ図鑑で学ぶ', p.onOpenYogaZukan], ['アーサナを試す', p.onOpenAsana]],
    breath: [['呼吸図鑑で学ぶ', p.onOpenBreathingZukan], ['呼吸を試す', p.onOpenBreath]],
    meditation: [['ヨガ図鑑で学ぶ', p.onOpenYogaZukan], ['瞑想を試す', p.onOpenMeditation]],
  };
  const q = quiz && !done ? quiz[at] : null;
  const picked = shown ? picks[at] : null;

  return (
    <section className="content-page k4">
      <TopBackLink onBackHome={p.onBackHome} />
      <header className="k4-head">
        <p>全日本ヨガ連盟の検定</p>
        <h1>ヨガ検定4級</h1>
        <p>ヨガの基礎知識を確かめる、無料の検定です。</p>
      </header>

      <div className="k4-state" role="note">
        {state === 'open' ? (
          <>
            <strong>登録なしで、今すぐ受けられます</strong>
            <p>3つから1つを選ぶ問題が25問。80点以上（100点満点）で合格です。時間の制限はなく、何度でも受けられます。連盟サイトの受験画面が開きます。</p>
            <a className="primary-button" href={KENTEI4.exam} target="_blank" rel="noopener noreferrer">4級を受ける（無料）</a>
            <p className="k4-small">合格画面にあるリンクは、古い場合があります。3級などの案内は、このページの下からご覧ください。</p>
          </>
        ) : state === 'external' ? (
          <>
            <strong>受験の申請を受け付けています</strong>
            <p>連盟の申請フォームに記入すると、受験用のURLがメールで届きます。</p>
            <a className="primary-button" href={KENTEI4.form} target="_blank" rel="noopener noreferrer">連盟の申請フォームを開く</a>
          </>
        ) : (
          <>
            <strong>新しい受験の申請は、お休みしています</strong>
            <p>ヨガ検定4級は、これからも続きます。メールを待たずに受けられるよう、受験のしくみを準備しています。再開の日が決まったら、このページでお知らせします。</p>
          </>
        )}
      </div>

      <section className="panel k4-panel" aria-label="無料の腕試し">
        {!quiz && (
          <>
            <h2>無料の腕試し</h2>
            <p>考え方、アーサナ、呼吸、瞑想から8問。登録なしで、その場で答えが分かります。</p>
            <button type="button" className="primary-button" onClick={start}>腕試しを始める</button>
            <p className="k4-small">YOGA AIのドリルから出す練習問題です。ヨガ検定4級の試験ではなく、合否はありません。</p>
          </>
        )}
        {q && (
          <>
            <p className="k4-small">{at + 1} / {quiz!.length}問　{TRIAL_FIELDS.find((f) => f.id === q.field)!.label}</p>
            <h2 ref={top} tabIndex={-1}>{q.questionText}</h2>
            <div className="k4-choices">
              {q.choices.map((c, i) => (
                <button key={c} type="button" disabled={shown} data-mark={shown ? (i === q.correctIndex ? 'right' : i === picked ? 'wrong' : undefined) : undefined} onClick={() => { setPicks([...picks, i]); setShown(true); }}>{c}</button>
              ))}
            </div>
            <div role="status">
              {shown && (
                <div className="k4-answer">
                  <p><strong>{picked === q.correctIndex ? '正解です。' : '違いました。'}</strong></p>
                  <p>{q.title}：{q.choices[q.correctIndex]}</p>
                </div>
              )}
            </div>
            {shown && <button type="button" className="primary-button" onClick={() => setShown(false)}>{picks.length === quiz!.length ? '結果を見る' : '次の問題'}</button>}
          </>
        )}
        {done && (
          <>
            <h2 ref={top} tabIndex={-1}>{quiz.length}問中 {quiz.filter((x, i) => picks[i] === x.correctIndex).length}問 正解でした</h2>
            <ul className="k4-result">
              {TRIAL_FIELDS.map((f) => {
                const mine = quiz.map((x, i) => ({ x, ok: picks[i] === x.correctIndex })).filter(({ x }) => x.field === f.id);
                return (
                  <li key={f.id}>
                    <p><strong>{f.label}</strong><span>{mine.filter((m) => m.ok).length} / {mine.length}</span></p>
                    <div>{learn[f.id].map(([label, go]) => <button key={label} type="button" className="secondary-button" onClick={go}>{label}</button>)}</div>
                  </li>
                );
              })}
            </ul>
            <div className="k4-row">
              <button type="button" className="primary-button" onClick={start}>もう一度挑戦する</button>
              <button type="button" className="secondary-button" onClick={p.onOpenAITeacher}>分からないところをAI先生に聞く</button>
            </div>
            <p className="k4-small">この結果は保存されません。画面を閉じると消えます。</p>
          </>
        )}
      </section>

      {state === 'open' && (
        <section className="panel k4-panel">
          <h2>合格証について</h2>
          <p>合格証（PDF）は、連盟の正会員の方に発行しています。正会員には、月額の会費がかかります。受験と合否の確認は、会員でなくても無料です。</p>
          <p>合格の記録は、連盟には残りません。希望する方は、「判定」が出ている合格画面を必ず保存し、お名前、正会員であること、分かれば会員番号を書いて、画面の画像と一緒に連盟へメールで送ってください。発行まで数か月かかる場合があります。</p>
        </section>
      )}

      <section className="panel k4-panel">
        <h2>すでに申請した方へ</h2>
        <dl>
          <dt>{state === 'open' ? '受験用のメールを待っている方' : '受験用のメールが届いている方'}</dt>
          <dd>{state === 'open' ? 'メールを待たずに、上のボタンから受けられます。' : '早めに受験してください。これまでの受験システムの終了にともない、メールのURLが開けなくなる場合があります。'}</dd>
          <dt>{state === 'open' ? '受験画面が開けない方' : 'メールが届かない方、URLが開けない方'}</dt>
          <dd>{state === 'open' ? '下の問い合わせ先へご連絡ください。' : '下の問い合わせ先へご連絡ください。申請に使ったメールアドレスを書いていただくと、確認が早くなります。'}</dd>
          <dt>すでに合格した方</dt>
          <dd>受け取った合格証は、そのままお持ちください。これから合格証を希望する方で、合格画面の画像が残っていない場合は、もう一度受けてください。何度でも無料です。</dd>
        </dl>
        <h3>問い合わせ先</h3>
        <p>一般社団法人 全日本ヨガ連盟<br /><a href={`mailto:${KENTEI4.mail}`}>{KENTEI4.mail}</a><br /><a href={KENTEI4.contact} target="_blank" rel="noopener noreferrer">お問い合わせフォーム</a></p>
      </section>

      <section className="panel k4-panel">
        <h2>続けて学ぶ</h2>
        <h3>ヨガ検定3級</h3>
        <p>筆記と、太陽礼拝の動画の提出があります。受験料のほかに、あとから連盟の正会員の会費（月額）が始まります。申し込む前に、条件を確かめてください。</p>
        <p><a href={KENTEI4.grade3} target="_blank" rel="noopener noreferrer">3級の条件を見る（連盟のページ）</a></p>
        <h3>LINEで続ける</h3>
        <p>YOGA AIのLINEを友だちに追加すると、LINEでも学べます。追加しなくても、腕試しと学習は使えます。</p>
        <p><a href={KENTEI4.line} target="_blank" rel="noopener noreferrer">LINEで友だちに追加する</a></p>
        {!p.signedIn && (
          <>
            <h3>無料会員登録</h3>
            <p>図鑑を読んだり、実践を記録したりできます。Google、LINE、メールで登録できます。LINEで登録しても、友だち追加とは別の手続きです。</p>
            <button type="button" className="secondary-button" onClick={p.onSignUp}>無料会員登録・ログイン</button>
          </>
        )}
      </section>
    </section>
  );
}
