import { useEffect, useRef, useState } from 'react';
import './textbook.css';
import {
  BOOK, PAGES, SAFETY, SOURCES, blocksFor, needsSafety, say, sourcesOf,
  type Block, type FlowStep, type Lang, type Level, type PracticeStep,
} from './textbook';
import o2Body from '../assets/textbook/o2-body.webp';
import sleepHero from '../assets/textbook/sleep-hero.webp';
import nadiHand from '../assets/textbook/nadi-hand.webp';
import sitali from '../assets/textbook/sitali.webp';
import bhramari from '../assets/textbook/bhramari.webp';
import cell from '../assets/textbook/cell.webp';
import spo2Devices from '../assets/textbook/spo2-devices.webp';

const MEDIA: Record<string, { src: string; w: number; h: number }> = {
  'o2-body': { src: o2Body, w: 720, h: 2041 },
  'sleep-hero': { src: sleepHero, w: 900, h: 1124 },
  'nadi-hand': { src: nadiHand, w: 126, h: 114 },
  sitali: { src: sitali, w: 560, h: 560 },
  bhramari: { src: bhramari, w: 560, h: 560 },
  cell: { src: cell, w: 1100, h: 733 },
  'spo2-devices': { src: spo2Devices, w: 1100, h: 733 },
};

const UI = {
  kentei: { ja: '呼吸検定', en: 'Foundation' },
  manager: { ja: '呼吸マネージャー', en: 'Manager' },
  managerOnly: { ja: '呼吸マネージャーの内容', en: 'Manager level' },
  print: { ja: '印刷・PDF', en: 'Print / PDF' },
  sources: { ja: '出典', en: 'Sources' },
  stopTitle: { ja: 'こう感じたら、すぐやめる', en: 'Stop at once if you notice' },
  prev: { ja: '戻る', en: 'Back' },
  next: { ja: '次へ', en: 'Next' },
  again: { ja: 'もう1回', en: 'Once more' },
  start: { ja: 'やってみる', en: 'Try it' },
  quit: { ja: 'やめる', en: 'Stop' },
  pace: { ja: '自分のペースで「次へ」を押します。', en: 'Tap Next at your own pace.' },
  avoid: { ja: '行わないとき', en: 'When not to practise' },
  dose: { ja: '回数の例', en: 'Suggested amount' },
  check: { ja: '確認問題', en: 'Check your understanding' },
  right: { ja: '正解です。', en: 'Correct.' },
  wrong: { ja: 'もう一度考えてみましょう。', en: 'Not quite. Try another.' },
  draft: { ja: '確認用の見本です。文章は承認前で、公開していません。', en: 'Preview only. This text is an unapproved draft. The English is also a draft.' },
  asana: { ja: 'アーサナ', en: 'Asana' },
  breath: { ja: '呼吸', en: 'Breath' },
  meditation: { ja: '瞑想', en: 'Meditation' },
  inhale: { ja: '吸う', en: 'In' },
  exhale: { ja: '吐く', en: 'Out' },
  ready: { ja: '準備', en: 'Ready' },
  left: { ja: '左', en: 'Left' },
  right2: { ja: '右', en: 'Right' },
} as const;

function Picture({ name, alt, className }: { name: string; alt: string; className?: string }) {
  const m = MEDIA[name];
  return <img className={className} src={m.src} width={m.w} height={m.h} alt={alt} />;
}

function Route({ block, lang }: { block: Extract<Block, { type: 'route' }>; lang: Lang }) {
  const [at, setAt] = useState(0);
  return (
    <div className="tb-route" data-wide={block.wide || undefined}>
      <div className="tb-route-figure">
        <Picture name={block.media} alt={say(block.alt, lang)} />
        {block.stops.map((s, i) => (
          <button
            key={i} type="button" className="tb-pin" style={{ left: `${s.x}%`, top: `${s.y}%` }}
            aria-pressed={at === i} aria-label={`${i + 1} ${say(s.name, lang)}`} onClick={() => setAt(i)}
          >{i + 1}</button>
        ))}
      </div>
      <div>
        <p className="tb-hint">{say(block.hint, lang)}</p>
        <ol className="tb-stops">
          {block.stops.map((s, i) => (
            <li key={i} data-on={at === i || undefined}>
              <button type="button" aria-expanded={at === i} onClick={() => setAt(i)}>
                <span className="tb-num">{i + 1}</span>{say(s.name, lang)}
              </button>
              <p>{say(s.text, lang)}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/*
  一晩の流れの例。NHLBIの説明に合わせ、深い眠り（N3）は前半に、レムは後半に多くした。
  5回・約7時間半。縦の並びは上から 起きている・レム・N1・N2・N3。
*/
const NIGHT: [string, number][] = [
  ['W', 8], ['N1', 6], ['N2', 18], ['N3', 48], ['N2', 10], ['R', 6],
  ['N2', 24], ['N3', 38], ['N2', 14], ['R', 14],
  ['N2', 42], ['N3', 16], ['N2', 14], ['R', 22],
  ['N1', 4], ['N2', 54], ['R', 30],
  ['N1', 4], ['N2', 44], ['R', 36], ['W', 4],
];
const LANE: Record<string, number> = { W: 0, R: 1, N1: 2, N2: 3, N3: 4 };

function Stages({ block, lang }: { block: Extract<Block, { type: 'stages' }>; lang: Lang }) {
  const [on, setOn] = useState('N3');
  const total = NIGHT.reduce((n, [, m]) => n + m, 0);
  const X = (m: number) => 44 + (m / total) * 306;
  const Y = (k: string) => 18 + LANE[k] * 30;
  let t = 0;
  const bars = NIGHT.map(([k, m]) => { const b = { k, x: X(t), w: (m / total) * 306 }; t += m; return b; });
  const names: Record<string, string> = { W: lang === 'ja' ? '覚醒' : 'Awake', R: lang === 'ja' ? 'レム' : 'REM', N1: 'N1', N2: 'N2', N3: 'N3' };
  return (
    <>
      <p className="tb-hint">{say(block.hint, lang)}</p>
      <div className="tb-stages">
        {block.stages.map((s) => (
          <button key={s.key} type="button" className="tb-stage" data-stage={s.key} aria-pressed={on === s.key} onClick={() => setOn(s.key)}>
            <small>{say(s.tag, lang)}</small><b>{say(s.name, lang)}</b><span>{say(s.text, lang)}</span>
          </button>
        ))}
      </div>
      <figure className="tb-night">
        <svg viewBox="0 0 360 190" role="img" aria-label={say(block.caption, lang)}>
          {Object.keys(LANE).map((k) => (
            <g key={k}>
              <text x="38" y={Y(k) + 4} textAnchor="end" className={on === k ? 'is-on' : ''}>{names[k]}</text>
              <line x1="44" x2="350" y1={Y(k)} y2={Y(k)} className="tb-lane" />
            </g>
          ))}
          <path className="tb-trace" d={bars.map((b, i) => `${i ? 'L' : 'M'}${b.x} ${Y(b.k)}L${b.x + b.w} ${Y(b.k)}`).join('')} />
          {bars.map((b, i) => (
            <rect key={i} x={b.x} y={Y(b.k) - 5} width={Math.max(2, b.w)} height="10" rx="3" data-stage={b.k} className={on === b.k ? 'is-on' : ''} />
          ))}
          <text x="44" y="180">{lang === 'ja' ? '眠り始め' : 'Falling asleep'}</text>
          <text x="350" y="180" textAnchor="end">{lang === 'ja' ? '朝' : 'Morning'}</text>
        </svg>
        <figcaption>{say(block.caption, lang)}</figcaption>
      </figure>
    </>
  );
}

const FLOW_ICON: Record<FlowStep['kind'], string> = {
  asana: 'M24 8a4 4 0 1 0 .1 0M24 17v13M24 30l-7 12M24 30l7 12M24 20 12 12M24 20l12-8',
  breath: 'M6 18h22a5 5 0 1 0-5-5M6 26h30a5 5 0 1 1-5 5M6 34h14a4 4 0 1 1-4 4',
  meditation: 'M24 8a4 4 0 1 0 .1 0M24 17v12M24 20l-10 12M24 20l10 12M8 40c6-7 12-9 16-9s10 2 16 9c-9 3-23 3-32 0',
};
function Flow({ steps, lang }: { steps: FlowStep[]; lang: Lang }) {
  return (
    <ol className="tb-flow">
      {steps.map((s) => (
        <li key={s.kind}>
          <svg viewBox="0 0 48 48" aria-hidden="true"><path d={FLOW_ICON[s.kind]} /></svg>
          <div><b>{say(UI[s.kind], lang)}</b><p>{say(s.text, lang)}</p></div>
        </li>
      ))}
    </ol>
  );
}

/** 鼻を正面から見た絵。練習する人の「左」は、鏡と同じく画面の左に置く。 */
function Nostril({ step, lang }: { step: PracticeStep; lang: Lang }) {
  const side = (s: 'L' | 'R', x: number) => {
    const open = step.open === s;
    return (
      <g className={open ? 'tb-air' : 'tb-shut'}>
        <ellipse cx={x} cy="86" rx="13" ry="8" />
        {open ? (
          <path key={step.dir + s} data-dir={step.dir} d={step.dir === 'in' ? `M${x} 134V102m-7 9 7-9 7 9` : `M${x} 100v32m-7-9 7 9 7-9`} />
        ) : <path d={`M${x - 9} 78l18 16M${x + 9} 78l-18 16`} />}
        <text x={x < 80 ? 22 : 138} y="90" textAnchor="middle">{say(s === 'L' ? UI.left : UI.right2, lang)}</text>
      </g>
    );
  };
  return (
    <svg className="tb-nose" viewBox="0 0 160 146" aria-hidden="true">
      <path className="tb-nose-line" d="M68 8c0 30-6 40-20 60-10 15-2 32 14 32 6 0 10 4 18 4s12-4 18-4c16 0 24-17 14-32-14-20-20-30-20-60" />
      {side('L', 62)}{side('R', 98)}
    </svg>
  );
}

function Practice({ block, lang }: { block: Extract<Block, { type: 'practice' }>; lang: Lang }) {
  const [at, setAt] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const step = at === null ? null : block.steps[at];
  const dirLabel = (d: PracticeStep['dir']) => say(d === 'in' ? UI.inhale : d === 'out' ? UI.exhale : UI.ready, lang);
  return (
    <>
      <div className="tb-practice-head">
        <Picture name={block.media} alt={say(block.alt, lang)} />
        <p>{say(block.text, lang)}</p>
      </div>
      <ol className="tb-steps">
        {block.steps.map((s, i) => (
          <li key={i} data-on={at === i || undefined}><b data-dir={s.dir}>{dirLabel(s.dir)}</b><span>{say(s.text, lang)}</span></li>
        ))}
      </ol>
      <p className="tb-dose"><b>{say(UI.dose, lang)}</b> {say(block.dose, lang)}</p>
      <p className="tb-avoid"><b>{say(UI.avoid, lang)}</b> {say(block.avoid, lang)}</p>
      <div className="tb-try" ref={panel}>
        {step === null ? (
          <button type="button" className="tb-main" onClick={() => setAt(0)}>{say(UI.start, lang)}</button>
        ) : (
          <>
            {block.visual === 'nostril'
              ? <Nostril step={step} lang={lang} />
              : <span key={at} className="tb-orb" data-dir={step.dir} aria-hidden="true" />}
            <p className="tb-now" aria-live="polite"><b>{dirLabel(step.dir)}</b>{say(step.text, lang)}</p>
            <p className="tb-hint">{say(UI.pace, lang)}</p>
            <div className="tb-row">
              <button type="button" onClick={() => setAt(null)}>{say(UI.quit, lang)}</button>
              <button type="button" className="tb-main" onClick={() => setAt((at! + 1) % block.steps.length)}>
                {say(at === block.steps.length - 1 ? UI.again : UI.next, lang)}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

function Check({ block, lang }: { block: Extract<Block, { type: 'check' }>; lang: Lang }) {
  const [pick, setPick] = useState<number | null>(null);
  const chosen = pick === null ? null : block.options[pick];
  return (
    <>
      <p className="tb-question">{say(block.question, lang)}</p>
      <div className="tb-options">
        {block.options.map((o, i) => (
          <button key={i} type="button" aria-pressed={pick === i} data-result={pick === i ? (o.correct ? 'right' : 'wrong') : undefined} onClick={() => setPick(i)}>
            {say(o.text, lang)}
          </button>
        ))}
      </div>
      <p className="tb-answer" role="status">
        {chosen && <><b>{say(chosen.correct ? UI.right : UI.wrong, lang)}</b> {say(chosen.why, lang)}</>}
      </p>
    </>
  );
}

function BlockView({ block, lang }: { block: Block; lang: Lang }) {
  const heading = block.type === 'check' ? say(UI.check, lang) : say(block.heading, lang);
  return (
    <section className="tb-block" data-type={block.type} data-manager={block.levels.includes(1) ? undefined : true}>
      {!block.levels.includes(1) && <span className="tb-badge">{say(UI.managerOnly, lang)}</span>}
      <h2>{heading}</h2>
      {block.type === 'route' && <Route block={block} lang={lang} />}
      {block.type === 'stages' && <Stages block={block} lang={lang} />}
      {block.type === 'facts' && (
        <>
          <dl className="tb-facts">
            {block.facts.map((f, i) => <div key={i}><dt>{say(f.label, lang)}</dt><dd>{say(f.value, lang)}</dd></div>)}
          </dl>
          <p>{say(block.text, lang)}</p>
        </>
      )}
      {block.type === 'note' && (
        <>
          {block.media && block.alt && <Picture className="tb-picture" name={block.media} alt={say(block.alt, lang)} />}
          <p>{say(block.text, lang)}</p>
        </>
      )}
      {block.type === 'flow' && <Flow steps={block.steps} lang={lang} />}
      {block.type === 'practice' && <Practice block={block} lang={lang} />}
      {block.type === 'check' && <Check block={block} lang={lang} />}
    </section>
  );
}

export function TextbookPreview() {
  const [pageId, setPageId] = useState(PAGES[0].id);
  const [level, setLevel] = useState<Level>(1);
  const [lang, setLang] = useState<Lang>('ja');
  const page = PAGES.find((p) => p.id === pageId) ?? PAGES[0];
  useEffect(() => { document.title = `${say(page.title, lang)}｜${say(BOOK, lang)}`; }, [page, lang]);
  return (
    <main className="tb" data-theme={page.theme} lang={lang}>
      <div className="tb-bar">
        <p className="tb-draft">{say(UI.draft, lang)}</p>
        <nav aria-label={say(BOOK, lang)}>
          {PAGES.map((p) => (
            <button key={p.id} type="button" aria-current={p.id === page.id ? 'page' : undefined} onClick={() => { setPageId(p.id); window.scrollTo(0, 0); }}>{p.id}</button>
          ))}
        </nav>
        <div className="tb-switch" role="group">
          <button type="button" aria-pressed={level === 1} onClick={() => setLevel(1)}>{say(UI.kentei, lang)}</button>
          <button type="button" aria-pressed={level === 2} onClick={() => setLevel(2)}>{say(UI.manager, lang)}</button>
        </div>
        <div className="tb-switch" role="group">
          <button type="button" aria-pressed={lang === 'ja'} onClick={() => setLang('ja')}>日本語</button>
          <button type="button" aria-pressed={lang === 'en'} onClick={() => setLang('en')}>English</button>
        </div>
        <button type="button" className="tb-print" onClick={() => window.print()}>{say(UI.print, lang)}</button>
      </div>
      <article key={page.id}>
        <header className="tb-hero" data-picture={page.hero ? true : undefined}>
          <div>
            <p className="tb-chapter">{say(page.chapter, lang)}</p>
            <h1>{say(page.title, lang)}</h1>
            <p className="tb-lead">{say(page.lead, lang)}</p>
          </div>
          {page.hero && page.heroAlt && <Picture name={page.hero} alt={say(page.heroAlt, lang)} />}
        </header>
        <div className="tb-body">
          {blocksFor(page, level).map((b) => <BlockView key={b.id} block={b} lang={lang} />)}
          {needsSafety(page) && (
            <aside className="tb-safety">
              <h2>{say(UI.stopTitle, lang)}</h2>
              <ul>{SAFETY.stop[lang].map((s) => <li key={s}>{s}</li>)}</ul>
              <p>{say(SAFETY.then, lang)}</p>
              <p>{say(SAFETY.ask, lang)}</p>
            </aside>
          )}
          <footer className="tb-sources">
            <h2>{say(UI.sources, lang)}</h2>
            <ul>
              {sourcesOf(page, level).map((id) => (
                <li key={id}>{SOURCES[id].url ? <a href={SOURCES[id].url!} target="_blank" rel="noreferrer">{SOURCES[id].title}</a> : SOURCES[id].title}</li>
              ))}
            </ul>
          </footer>
        </div>
      </article>
    </main>
  );
}
