import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BENEFITS, EXAMS, MATERIALS, MONTHLY_FEE, PATHS, PEOPLE, STATUS, exam, type ExamId, type PathId, type PersonId } from './catalog';
import { QuickCheck, SETS, type CheckResult } from './QuickCheck';
import './learn-next.css';

/*
  学び・検定の新しい画面の試作。確認用のアドレスだけで出る（preview.ts）。DBにも外部にもつながらない。
  画面はアドレスの # で切り替える。スマートフォンの「戻る」で、前の画面へ戻れる。
*/
type Quiz = 'yoga' | 'breath';
type View = { at: 'home' } | { at: 'exam'; id: ExamId } | { at: 'check'; id: Quiz } | { at: 'result'; id: Quiz };
const read = (): View => {
  const [at, id] = window.location.hash.replace('#', '').split('.');
  if (at === 'exam' && EXAMS.some((e) => e.id === id)) return { at, id: id as ExamId };
  if ((at === 'check' || at === 'result') && (id === 'yoga' || id === 'breath')) return { at, id };
  return { at: 'home' };
};
const go = (to: string) => { window.location.hash = to; };
const Tag = ({ s, children }: { s?: string; children: ReactNode }) => <span className="ln-tag" data-s={s}>{children}</span>;

export function LearnNext() {
  const [view, setView] = useState<View>(read);
  const [who, setWho] = useState<PersonId>('new');
  const [results, setResults] = useState<Partial<Record<Quiz, CheckResult>>>({});
  const [path, setPath] = useState<PathId | null>(null);
  const [filter, setFilter] = useState<ExamId | 'all'>('all');
  const main = useRef<HTMLElement>(null);
  const person = PEOPLE.find((p) => p.id === who)!;
  useEffect(() => {
    const on = () => { setView(read()); window.scrollTo(0, 0); main.current?.focus({ preventScroll: true }); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  const questions = useMemo(() => (view.at === 'check' ? SETS[view.id]() : []), [view]);

  return (
    <div className="ln">
      <div className="ln-demo">
        <p>画面の試作です。学習の状況と資格は見本で、保存も送信もしません。</p>
        <div role="group" aria-label="見る人を切り替える">{PEOPLE.map((p) => <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => setWho(p.id)}>{p.label}</button>)}</div>
      </div>
      <main ref={main} tabIndex={-1}>
        {view.at === 'home' && <Home />}
        {view.at === 'exam' && <Detail id={view.id} />}
        {view.at === 'check' && <section className="ln-in"><Back /><QuickCheck key={view.id} questions={questions} onDone={(r) => { setResults({ ...results, [view.id]: r }); go(`result.${view.id}`); }} /></section>}
        {view.at === 'result' && <Result id={view.id} />}
      </main>
    </div>
  );

  function Back() { return <button type="button" className="ln-back" onClick={() => go('home')}>学び・検定へ戻る</button>; }

  function Home() {
    const recent = (['yoga', 'breath'] as const).filter((k) => results[k]);
    const weak = person.weak;
    const shown = MATERIALS.filter((m) => filter === 'all' || m.exams.includes(filter));
    return (
      <>
        <header className="ln-hero"><div className="ln-in"><h1>ヨガと呼吸を、どう生かしたいですか？</h1><p>興味のあるところから始められます。</p></div></header>

        <section className="ln-in" aria-labelledby="ln-1">
          <h2 id="ln-1">無料で挑戦</h2>
          <div className="ln-two">
            <button type="button" className="ln-try" data-c="A" onClick={() => go('exam.grade4')}><b>ヨガ検定4級</b><span>知っていることと、これから学びたいことが分かります。</span><em>腕試し8問から</em></button>
            <button type="button" className="ln-try" data-c="B" onClick={() => go('check.breath')}><b>呼吸チェック10問</b><span>登録なし。答えの理由を、その場で読めます。</span><em>今すぐ始める</em></button>
          </div>
        </section>

        <section className="ln-in" aria-labelledby="ln-2">
          <h2 id="ln-2">自分の学習状況</h2>
          {recent.map((k) => <button key={k} type="button" className="ln-line" onClick={() => go(`result.${k}`)}><b>{k === 'yoga' ? '4級の腕試し' : '呼吸チェック'}</b><span>{results[k]!.total}問中{results[k]!.right}問 正解</span></button>)}
          {who === 'new' ? (
            <p className="ln-box">{recent.length ? '無料登録をすると、これからの学習を残せるようになります。' : '無料で挑戦すると、ここに結果と、次に学ぶとよいところが出ます。'}</p>
          ) : (
            <>
              {person.resume && <a className="ln-resume" href={person.resume.href}><span>前回の続き</span><b>{person.resume.title}</b><span>{person.resume.text}</span></a>}
              <ul className="ln-progress">{person.progress.map((x) => <li key={x.name}><p><b>{x.name}</b><span>{x.done} / {x.all}</span></p><div className="ln-bar" aria-hidden="true"><i style={{ width: `${(x.done / x.all) * 100}%` }} /></div></li>)}</ul>
              <h3>もう少し学びたい分野</h3>
              {weak.map((w) => <p key={w.field} className="ln-weak"><b>{w.field}</b><a href={w.href}>{w.to}</a></p>)}
              <h3>取得した資格</h3>
              <p>{person.awards.map((a) => a.name).join('、')}　<button type="button" className="ln-link" onClick={() => document.getElementById('ln-5')?.scrollIntoView({ behavior: 'smooth' })}>記録を見る</button></p>
            </>
          )}
        </section>

        <section className="ln-in" aria-labelledby="ln-3">
          <h2 id="ln-3">目的から選ぶ</h2>
          <p className="ln-small">順番は学習のおすすめです。前の検定に合格していなくても進めます。受験の条件は、検定ごとに書いてあります。</p>
          {PATHS.map((p) => (
            <div key={p.id} className="ln-path" data-c={p.id}>
              <button type="button" aria-expanded={path === p.id} onClick={() => setPath(path === p.id ? null : p.id)}><b>{p.name}</b><span>{p.lead}</span></button>
              {path === p.id && (
                <ol>{p.steps.map((s) => {
                  const e = s.exam ? exam(s.exam) : null;
                  return <li key={e?.id ?? s.label}>{e
                    ? <button type="button" onClick={() => go(`exam.${e.id}`)}><b>{e.name}</b><span>{e.lead}</span><span><Tag>{e.fee === '未定' ? '料金は未定' : e.fee}</Tag><Tag s={e.status}>{STATUS[e.status]}</Tag></span></button>
                    : s.href ? <a href={s.href}><b>{s.label}</b><span>{s.text}</span></a> : <div><b>{s.label}</b><span>{s.text}</span></div>}</li>;
                })}</ol>
              )}
            </div>
          ))}
        </section>

        <section className="ln-in" aria-labelledby="ln-4">
          <h2 id="ln-4">教材から学ぶ</h2>
          <p className="ln-small">1つの教材を、いくつもの検定で使います。検定との組み合わせと、使える人は案です。</p>
          <label className="ln-pick">学びたい検定<select value={filter} onChange={(e) => setFilter(e.target.value as ExamId | 'all')}><option value="all">すべての教材</option>{EXAMS.filter((e) => MATERIALS.some((m) => m.exams.includes(e.id))).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}</select></label>
          <ul className="ln-mats">{shown.map((m) => {
            const body = <><span className="ln-kind">{m.kind}</span><b>{m.name}</b><span>{m.amount}</span><span><Tag>{m.reader}</Tag>{m.state && <Tag s="soon">{m.state}</Tag>}</span></>;
            return <li key={m.name}>{m.href ? <a href={m.href}>{body}</a> : <div>{body}</div>}</li>;
          })}</ul>
        </section>

        <section className="ln-in" aria-labelledby="ln-5">
          <h2 id="ln-5">取得資格・合格証</h2>
          {person.awards.length === 0 ? <p className="ln-box">合格すると、ここに記録が並びます。ほかで取った資格は、連盟や協会の確認ができたものから載せる予定です。</p>
            : <ul className="ln-awards">{person.awards.map((a) => <li key={a.name} data-k={a.kind}><span>{a.kind === 'badge' ? 'デジタルバッジ' : '正式な合格証'}</span><b>{a.name}</b><p>{a.text}</p></li>)}</ul>}
          {who !== 'new' && <p className="ln-small">見本の記録です。</p>}
        </section>

        <section className="ln-member" aria-labelledby="ln-6"><div className="ln-in">
          <h2 id="ln-6">{who === 'member' ? '正会員の特典' : '正会員の案内'}</h2>
          <p>{who === 'member' ? '会費の中で使えるようにする予定の機能です。追加の料金はかからない設計を検討しています。' : `月額${MONTHLY_FEE.toLocaleString('ja-JP')}円の、全日本ヨガ連盟の会員制度です。次の機能を、会費の中で使えるようにする予定です。`}</p>
          <ul>{BENEFITS.map((b) => <li key={b}><span>{b}</span><Tag s="soon">準備中</Tag></li>)}</ul>
          <p>受験料、講座料、専門資格の認定料は別です。</p>
          {who !== 'member' && <><p><b>すでに会費を払っている方は、もう一度申し込まないでください。</b>今の会費のまま使えるよう、会員の確認方法を準備しています。</p><a className="ln-white" href="https://yogaorg.jp/exam/index.html">正会員の条件を見る（連盟のページ）</a></>}
        </div></section>
      </>
    );
  }

  function Detail({ id }: { id: ExamId }) {
    const e = exam(id);
    const mats = MATERIALS.filter((m) => m.exams.includes(id));
    const c = PATHS.find((p) => p.steps.some((s) => s.exam === id))!.id;
    return (
      <>
        <header className="ln-dhead" data-c={c}><div className="ln-in"><Back /><h1>{e.name}</h1><p>{e.lead}</p><p><Tag>{e.fee === '未定' ? '料金は未定' : e.fee}</Tag><Tag s={e.status}>{STATUS[e.status]}</Tag></p></div></header>
        <section className="ln-in">
          {e.note && <p className="ln-box">{e.note}</p>}
          {e.action && (e.action.quiz ? <button type="button" className="ln-main" onClick={() => go(`check.${e.action!.quiz}`)}>{e.action.label}</button> : <a className="ln-main" href={e.action.href}>{e.action.label}</a>)}
          <h2>受験の前に</h2>
          <dl className="ln-dl"><div><dt>受験の条件</dt><dd>{e.condition}</dd></div><div><dt>学び方</dt><dd>{e.learn}</dd></div><div><dt>認定する団体</dt><dd>{e.certifier}</dd></div><div><dt>試験の実施</dt><dd>{e.examiner}</dd></div></dl>
          {mats.length > 0 && <><h2>使う教材</h2><ul className="ln-list">{mats.map((m) => <li key={m.name}>{m.href ? <a href={m.href}>{m.name}</a> : <span>{m.name}</span>}<span className="ln-small">{m.state ?? m.reader}</span></li>)}</ul></>}
          <h2>このあと進める先</h2>
          <Next ids={e.next} />
          {id === 'pro' && <ul className="ln-list"><li><a href="/listing/teacher">先生として登録する</a><span className="ln-small">資格を確認したあと</span></li></ul>}
          {id === 'yoga-manager' && <ul className="ln-list"><li><a href="/search">開催を頼める先生を探す</a></li></ul>}
        </section>
      </>
    );
  }

  function Next({ ids }: { ids: ExamId[] }) {
    return <ul className="ln-list">{ids.map((n) => <li key={n}><button type="button" className="ln-link" onClick={() => go(`exam.${n}`)}>{exam(n).name}</button><span className="ln-small">{STATUS[exam(n).status]}</span></li>)}</ul>;
  }

  function Result({ id }: { id: Quiz }) {
    const r = results[id];
    if (!r) return <section className="ln-in"><Back /><p className="ln-box">まだ結果がありません。</p><button type="button" className="ln-main" onClick={() => go(`check.${id}`)}>始める</button></section>;
    const weak = r.fields.filter((f) => f.right < f.total);
    const study: Record<string, [string, string]> = { アーサナ: ['アーサナを試す', '/asana'], 呼吸: ['呼吸を試す', '/breath'], 瞑想: ['瞑想を試す', '/meditation'], ヨガの考え方: ['ドリルで確かめる', '/pro-yoga/drill'], ヨガと呼吸: ['呼吸を試す', '/breath'] };
    return (
      <section className="ln-in">
        <Back />
        <h1>{r.total}問中 {r.right}問 正解でした</h1>
        <p className="ln-small">練習の結果です。検定の合否ではありません。</p>
        <ul className="ln-progress">{r.fields.map((f) => <li key={f.name}><p><b>{f.name}</b><span>{f.right} / {f.total}</span></p><div className="ln-bar" aria-hidden="true"><i style={{ width: `${(f.right / f.total) * 100}%` }} /></div></li>)}</ul>
        <h2>{weak.length ? '次に学ぶとよいところ' : 'さらに深めるなら'}</h2>
        {(weak.length ? weak : r.fields).slice(0, 3).map((f) => { const [label, href] = study[f.name] ?? ['図鑑で確かめる', '/learn']; return <p key={f.name} className="ln-weak"><b>{f.name}</b><a href={href}>{label}</a></p>; })}
        <ul className="ln-list"><li><a href="/teacher">分からないところをAI先生に聞く</a></li><li><a href="/diagnosis">AI診断で、今日の練習を見つける</a></li></ul>
        <h2>挑戦できる検定</h2>
        <Next ids={id === 'yoga' ? ['grade3', 'breath'] : ['breath', 'grade4']} />
        <h2>続けるなら</h2>
        <p>無料登録は、Google、LINE、メールでできます。LINEの友だち追加は別の手続きで、しなくても使えます。</p>
        <button type="button" className="ln-sub" onClick={() => go(`check.${id}`)}>もう一度挑戦する</button>
      </section>
    );
  }
}
