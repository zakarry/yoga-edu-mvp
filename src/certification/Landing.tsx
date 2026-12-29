import { useEffect, useState } from 'react';
import { LegalLinks, type LegalPageId } from './LegalPage';
import trial from './trial.json';

/*
  呼吸検定の募集ページ（試作）。登録しなくても、内容・受験条件・料金が分かるようにする。
  数字と価格は、サーバーから受け取る。ここには書かない。受付を始めるまでは、申し込めるように見せない。
  効果の約束、国家資格や外国政府の認定と受け取れる表現は使わない。
*/
export interface LandingFacts { /** 資格を認定する団体。 */ body: string; critical: number; questions: number; minutes: number; pass: string; safety: string; attempts: number; days: number; dayEnd?: boolean; retakeHours?: number; memberOnce?: boolean; /** 決まっていないものは null。null の価格は出さない。 */ general: number | null; member: number | null; dues: number | null; memberMonths: number | null }
const yen = (n: number) => `${n.toLocaleString('ja-JP')}円`;

const LEARN: [string, string][] = [
  ['空気の通り道と、息が入るしくみ', '鼻から肺胞まで。横隔膜の動き。'],
  ['酸素と、細胞のエネルギー', '血液が運び、細胞が使うまで。'],
  ['脳・自律神経と呼吸', '緊張すると息が速くなるわけ。'],
  ['眠り、仕事、運動、声', '毎日の場面での、呼吸との付き合い方。'],
  ['ヨガの呼吸と瞑想', 'アーサナ、呼吸、瞑想のつながり。'],
  ['安全', 'やめる目安と、119番や受診につなぐ判断。'],
];
const WHO = ['自分や家族のために、呼吸を正しく知りたい', 'ヨガを始めた、または教えている', '緊張しやすい場面がある', '歌、スポーツ、人前で話す仕事をしている'];

function Trial({ onDone }: { onDone: () => void }) {
  const [at, setAt] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const [right, setRight] = useState(0);
  const q = trial[at];
  if (!q) return (
    <div className="cl-trial">
      <h3>{trial.length}問中 {right}問 正解でした</h3>
      <p>間違えたところは、無料の教科書で確かめられます。何度でもやり直せます。成績は保存しません。</p>
      <div className="ct-row"><button type="button" onClick={() => { setAt(0); setRight(0); setPick(null); }}>もう一度</button><button type="button" className="ct-main" onClick={onDone}>教科書を見る</button></div>
    </div>
  );
  return (
    <div className="cl-trial">
      <p className="ct-time"><span>お試し {at + 1} / {trial.length}</span></p>
      <h3>{q.text}</h3>
      <div className="ct-choices">{q.choices.map((c, i) => <button key={c} type="button" aria-pressed={pick === i} disabled={pick !== null} data-right={pick !== null && i === q.answer ? true : undefined} onClick={() => { setPick(i); if (i === q.answer) setRight(right + 1); }}>{c}</button>)}</div>
      {pick !== null && (
        <div role="status">
          <p className="cl-why"><b>{pick === q.answer ? '正解です。' : '違いました。'}</b>{pick === q.answer ? '' : `${q.reasons[pick]}　正解は「${q.choices[q.answer]}」。`}{q.reasons[q.answer]}</p>
          <button type="button" className="ct-main" onClick={() => { setAt(at + 1); setPick(null); }}>{at + 1 === trial.length ? '結果を見る' : '次の問題'}</button>
        </div>
      )}
    </div>
  );
}

export function Landing({ facts: f, open, trial = false, sample = false, onApply, onTextbook, onLegal }: { facts: LandingFacts; open: boolean; /** お試し10問を開いた状態で始める。 */ trial?: boolean; /** 見本の画面。受付前でも申込の画面を見せる。 */ sample?: boolean; onApply: () => void; onTextbook: () => void; onLegal: (id: LegalPageId) => void }) {
  const [trying, setTrying] = useState(trial);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => { if (trial) go('cl-trial'); }, [trial]);
  const startTrial = () => { setTrying(true); window.setTimeout(() => go('cl-trial'), 50); };
  return (
    <div className="cl">
      <header className="cl-hero">
        <p className="cl-by">{f.body}の検定</p>
        <h1>毎日の呼吸を、説明できる知識に。</h1>
        <p>呼吸のしくみと、安全な練習のしかたを学ぶ「呼吸検定」。教科書は無料。スマートフォンで学び、そのまま受けられます。</p>
        <svg viewBox="0 0 360 70" aria-hidden="true"><path d="M0 40c30 0 30-26 60-26s30 26 60 26c40 0 40-30 80-30s36 30 70 30c30 0 40-20 90-20" /></svg>
        <div className="ct-row">
          <button type="button" className="ct-main" onClick={startTrial}>無料で10問ためす</button>
          <button type="button" onClick={onTextbook}>無料の教科書を読む</button>
        </div>
        {!open && <p className="cl-soon">受験の申込は準備中です。始まる日は、このページでお知らせします。</p>}
      </header>

      {trying && <section id="cl-trial" className="cl-band"><Trial onDone={onTextbook} /></section>}

      <section>
        <h2>呼吸検定を受ける意味</h2>
        <p>呼吸は、1日じゅう続いているのに、習う機会がほとんどありません。インターネットには「この呼吸で必ずよくなる」という話もあふれています。</p>
        <p>この検定で確かめるのは、上手に息を吸えるかではありません。<b>体のしくみを自分の言葉で言えること、言いすぎに気づけること、危ないときにやめられること</b>です。</p>
      </section>

      <section>
        <h2>こんな人に</h2>
        <ul className="ct-list">{WHO.map((x) => <li key={x}>{x}</li>)}</ul>
        <p>ヨガの経験はいりません。体の柔らかさも関係ありません。</p>
      </section>

      <section>
        <h2>学べること</h2>
        <dl className="cl-learn">{LEARN.map(([t, d]) => <div key={t}><dt>{t}</dt><dd>{d}</dd></div>)}</dl>
      </section>

      <section>
        <h2>合格すると</h2>
        <p>呼吸の基礎と安全の知識について、{f.body}の試験に合格したことを示せます。氏名入りの合格証と合格番号が届き、番号が本物かどうかを、だれでも確かめられます。</p>
        <p className="cl-limit">医療の資格や国家資格ではありません。外国の政府が認定した資格でもありません。人の体を診たり、治療したり、指導者を名乗ったりする資格にはなりません。</p>
      </section>

      <section>
        <h2>受験までの流れ</h2>
        <ol className="cl-steps">
          <li><b>教科書を読む</b>登録なしで読めます。</li>
          <li><b>お試し10問を解く</b>登録なしで、何度でも。</li>
          <li><b>YOGA AIに無料登録して申し込む</b>支払いはクレジットカードです。</li>
          <li><b>好きな時に受ける</b>支払った日から、{f.dayEnd === false ? `${f.days}日後の同じ時刻まで` : `翌日を1日目として${f.days}日目の23時59分（日本時間）まで`}。最大{f.attempts}回。支払った当日から受けられます。期限の近くで申し込んだり始めたりすると、残りの回を使い切れないことがあります。</li>
          <li><b>すぐに結果が出る</b>届かなかったときは、復習する分野が分かります。</li>
        </ol>
      </section>

      <section>
        <h2>試験の内容</h2>
        <dl className="ct-facts">
          <div><dt>問題</dt><dd>4択 {f.questions}問</dd></div><div><dt>時間</dt><dd>{f.minutes}分</dd></div><div><dt>合格</dt><dd>{f.pass}</dd></div><div><dt>安全の問題</dt><dd>{f.safety}</dd></div>
        </dl>
        <p>救急や中止の判断など、必ず正解してほしい問題が{f.critical}問あります。3つの条件がすべてそろうと合格です。出題の範囲は、無料の教科書の中だけです。</p>
      </section>

      <section id="cl-price" className="cl-band">
        <h2>受験料</h2>
        <div className="cl-prices">
          <div><span>一般</span><b>{f.general === null ? '準備中' : yen(f.general)}</b><small>税込・{f.attempts}回まで</small></div>
          {f.member !== null && <div><span>正会員</span><b>{yen(f.member)}</b><small>税込・{f.attempts}回まで</small></div>}
        </div>
        {f.general !== null && f.member !== null && (
          <>
            <h3>正会員の割引</h3>
            <p>{f.body}の正会員{f.dues !== null && `（月${yen(f.dues)}）`}は、受験料が{yen(f.general - f.member)}安くなります。会費{f.memberMonths}か月分以上の支払いを連盟が確認できた方が対象です。{f.memberOnce ? '1人1回だけ使えます。' : '改めて申し込むときも、その時点で条件を満たしていれば使えます。'}無料の月だけでは使えません。確認が終わる前に申し込むと、一般の価格になります。</p>
            <p>正会員には、会費が毎月かかります。検定だけを1回受けるなら、続ける会費も含めて比べてください。</p>
          </>
        )}
        {open ? <button type="button" className="ct-main" onClick={onApply}>申込へ進む</button> : <><p className="cl-soon">申込は準備中です。価格や回数は、始まるまでに変わることがあります。</p>{sample && <button type="button" onClick={onApply}>（見本）申込の画面を見る</button>}</>}
      </section>

      <section>
        <h2>よくある質問</h2>
        {([
          ['教科書のほかに、買うものはありますか', 'ありません。答えに必要な知識は、すべて無料の教科書に書いてあります。どの問題が出るかは、お伝えしていません。'],
          ['会場へ行く必要はありますか', 'いいえ。スマートフォンかパソコンで、インターネットにつながる場所から受けられます。'],
          ['途中で通信が切れたら', '答えは1問ずつ保存されます。残り時間の中で、続きから受けられます。連盟側の障害で受けられなかったときは、回数を戻し、復旧のあと少なくとも14日は受けられるようにします。'],
          ['取り消せますか', '受験期限の中で、最初の試験を始める前なら、全額を返金します。始めたあとや、一度も受けないまま期限が過ぎたあとは、ご自身の都合による返金は原則としてできません。'],
          ['落ちたら、また払いますか', `${f.attempts}回までは、追加の費用はかかりません。次に受けられるのは、前の試験の開始から${f.retakeHours ?? 24}時間が過ぎ、不合格が確定したあとです。`],
          ['期限の近くに受けるときの注意はありますか', `受験期限の近くで申し込んだり、試験を始めたりすると、待ち時間のため、${f.attempts}回を使い切れないことがあります。期限内に始めた試験は、制限時間まで受けられます。`],
          ['合格に期限はありますか', '呼吸検定の合格は、原則として生涯有効です。'],
          ['呼吸法で病気は治りますか', '治療の方法ではありません。治療中の方、妊娠中の方、体調に不安のある方は、練習の前に医師に相談してください。'],
        ] as const).map(([q, a]) => <details key={q} className="ct-more"><summary>{q}</summary><p>{a}</p></details>)}
      </section>

      <section>
        <h2>その先へ：呼吸マネージャー</h2>
        <p>呼吸検定に合格した人が、人に伝える力を身につけるための、次の資格です。筆記のほかに、説明と実技の審査を予定しています。いまは準備中で、申し込めません。</p>
      </section>

      <LegalLinks onOpen={onLegal} />

      <div className="cl-bar"><button type="button" onClick={startTrial}>10問ためす</button><button type="button" className="ct-main" onClick={() => (open ? onApply() : go('cl-price'))}>{open ? '申し込む' : '受験料を見る'}</button></div>
    </div>
  );
}
