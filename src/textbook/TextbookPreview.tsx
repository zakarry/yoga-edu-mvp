import { Fragment, useEffect, useRef, useState, type ReactNode } from 'react';
import './textbook.css';
import {
  APPROVED_PAGE_IDS, BOOK, PAGES, REVISION, SAFETY, SOURCES, blocksFor, commonBefore, noteFor, say, sourcesOf, toneOf,
  type TextbookPage, type Block, type FlowStep, type Lang, type Level, type NoteSize, type PracticeStep, type Text, type Tone,
} from './textbook';
import { TextbookDrill } from './TextbookDrill';
import legacy from './legacy.json';
import o2Body from '../assets/textbook/o2-body.webp';
import sleepHero from '../assets/textbook/sleep-hero.webp';
import nadiHand from '../assets/textbook/nadi-hand.webp';
import sitali from '../assets/textbook/sitali.webp';
import bhramari from '../assets/textbook/bhramari.webp';
import chestHands from '../assets/textbook/chest-hands.webp';
import shouldersUp from '../assets/textbook/shoulders-up.webp';
import ribsHands from '../assets/textbook/ribs-hands.webp';
import bellyRibs from '../assets/textbook/belly-ribs.webp';
import brainProfile from '../assets/textbook/brain-profile.webp';
import seated from '../assets/textbook/seated.webp';
import sunrise from '../assets/textbook/sunrise.webp';
import cell from '../assets/textbook/cell.webp';
import spo2Devices from '../assets/textbook/spo2-devices.webp';
import airwayRoute from '../assets/textbook/airway-route.webp';
import alveoliClose from '../assets/textbook/alveoli-close.webp';
import breathIn from '../assets/textbook/breath-in.webp';
import breathOut from '../assets/textbook/breath-out.webp';
import sensors from '../assets/textbook/sensors.webp';
import redCell from '../assets/textbook/red-cell.webp';
import vocalFolds from '../assets/textbook/vocal-folds.webp';
import walkAfterRun from '../assets/textbook/walk-after-run.webp';
import chairYoga from '../assets/textbook/chair-yoga.webp';
import deskPause from '../assets/textbook/desk-pause.webp';

const MEDIA: Record<string, { src: string; w: number; h: number }> = {
  'o2-body': { src: o2Body, w: 720, h: 2041 },
  'sleep-hero': { src: sleepHero, w: 900, h: 1124 },
  'nadi-hand': { src: nadiHand, w: 560, h: 560 },
  sitali: { src: sitali, w: 560, h: 560 },
  bhramari: { src: bhramari, w: 560, h: 560 },
  'chest-hands': { src: chestHands, w: 760, h: 760 },
  'shoulders-up': { src: shouldersUp, w: 560, h: 560 },
  'ribs-hands': { src: ribsHands, w: 560, h: 560 },
  'belly-ribs': { src: bellyRibs, w: 560, h: 560 },
  'brain-profile': { src: brainProfile, w: 1000, h: 1000 },
  'seated': { src: seated, w: 860, h: 860 },
  'sunrise': { src: sunrise, w: 1000, h: 626 },
  cell: { src: cell, w: 1100, h: 733 },
  'spo2-devices': { src: spo2Devices, w: 1100, h: 733 },
  'airway-route': { src: airwayRoute, w: 675, h: 1000 },
  'alveoli-close': { src: alveoliClose, w: 1000, h: 763 },
  'breath-in': { src: breathIn, w: 750, h: 1000 },
  'breath-out': { src: breathOut, w: 750, h: 1000 },
  'sensors': { src: sensors, w: 536, h: 1000 },
  'red-cell': { src: redCell, w: 1000, h: 590 },
  'vocal-folds': { src: vocalFolds, w: 1000, h: 725 },
  'walk-after-run': { src: walkAfterRun, w: 484, h: 1000 },
  'chair-yoga': { src: chairYoga, w: 1000, h: 897 },
  'desk-pause': { src: deskPause, w: 1000, h: 926 },
};

const UI = {
  kentei: { ja: '呼吸検定', en: 'Foundation' },
  manager: { ja: '呼吸マネージャー', en: 'Manager' },
  managerOnly: { ja: '呼吸マネージャーの内容', en: 'Manager level' },
  print: { ja: '印刷・PDF', en: 'Print / PDF' },
  sources: { ja: '出典', en: 'Sources' },
  prev: { ja: '戻る', en: 'Back' },
  next: { ja: '次へ', en: 'Next' },
  again: { ja: 'もう1回', en: 'Once more' },
  start: { ja: 'やってみる', en: 'Try it' },
  quit: { ja: 'やめる', en: 'Stop' },
  pace: { ja: '自分のペースで「次へ」を押します。', en: 'Tap Next at your own pace.' },
  avoid: { ja: '行わないとき', en: 'When not to practise' },
  dose: { ja: '目安', en: 'Suggested amount' },
  check: { ja: '確認問題', en: 'Check your understanding' },
  right: { ja: '正解です。', en: 'Correct.' },
  wrong: { ja: 'もう一度考えてみましょう。', en: 'Not quite. Try another.' },
  draft: { ja: '確認用の見本です。このページの文章は承認前で、公開していません。', en: 'Preview only. The text on this page is an unapproved draft. The English is also a draft.' },
  approved: { ja: '確認用の見本です。承認ずみの本文に、改訂2の案（承認前）を重ねています。公開していません。', en: 'Preview only. Approved Japanese text with the draft of revision 2 on top. Not public. The English is a draft.' },
  asana: { ja: 'アーサナ', en: 'Asana' },
  breath: { ja: '呼吸', en: 'Breath' },
  meditation: { ja: '瞑想', en: 'Meditation' },
  inhale: { ja: '吸う', en: 'In' },
  exhale: { ja: '吐く', en: 'Out' },
  ready: { ja: '準備', en: 'Ready' },
  hold: { ja: '止める', en: 'Hold' },
  watch: { ja: '見守る', en: 'Watch' },
  count: { ja: '1分間数える', en: 'Count for one minute' },
  counting: { ja: '数えています。あと', en: 'Counting. Seconds left:' },
  done: { ja: '1分たちました。数えた回数を入れてください。', en: 'One minute is up. Enter your count.' },
  times: { ja: '1分間の回数', en: 'Breaths in one minute' },
  posture: { ja: '姿勢', en: 'Posture' },
  before: { ja: '測る前にしていたこと・今の気分', en: 'What you did before, and how you feel' },
  local: { ja: 'ここに書いたことは、保存も送信もしません。残したいときは、紙に写してください。', en: 'What you write here is not saved or sent. Copy it onto paper to keep it.' },
  left: { ja: '左', en: 'Left' },
  right2: { ja: '右', en: 'Right' },
} as const;

function Picture({ name, alt, className }: { name: string; alt: string; className?: string }) {
  const m = MEDIA[name];
  return <img className={className} src={m.src} width={m.w} height={m.h} style={className ? { maxWidth: Math.min(420, m.w * 1.4) } : undefined} alt={alt} />;
}

function Route({ block, lang }: { block: Extract<Block, { type: 'route' }>; lang: Lang }) {
  const [at, setAt] = useState(0);
  return (
    <div className="tb-route" data-wide={block.wide || undefined}>
      <div className="tb-route-figure">
        <Picture name={block.media} alt={say(block.alt, lang)} />
        <svg className="tb-leads" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {block.stops.map((s, i) => s.to && <g key={i}><line x1={s.x} y1={s.y} x2={s.to[0]} y2={s.to[1]} /><line x1={s.x} y1={s.y} x2={s.to[0]} y2={s.to[1]} /></g>)}
        </svg>
        {block.stops.map((s, i) => s.to && <span key={i} className="tb-target" style={{ left: `${s.to[0]}%`, top: `${s.to[1]}%` }} />)}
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
              <div className="tb-stop-text">
                <p>{say(s.text, lang)}</p>
                {s.media && <Picture className="tb-picture" name={s.media} alt="" />}
              </div>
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

const TONE: Record<Tone, Text | null> = {
  try: { ja: 'やってみよう', en: 'Practice' }, science: { ja: '科学・体のしくみ', en: 'Science and the body' }, find: { ja: '発見', en: 'Discovery' },
  yoga: { ja: 'ヨガの伝統', en: 'Yoga tradition' }, care: { ja: '大切な注意', en: 'Take care' }, plain: null,
};

const DIR = { in: UI.inhale, out: UI.exhale, ready: UI.ready, hold: UI.hold, watch: UI.watch } as const;

/** 四つの区間を、正方形の四辺に見立てた図。いまの辺を太くする。 */
function Square({ at, steps, lang }: { at: number; steps: PracticeStep[]; lang: Lang }) {
  const sides = ['M30 150V30', 'M30 30H150', 'M150 30V150', 'M150 150H30'];
  const label: [number, number][] = [[62, 94], [90, 54], [120, 94], [90, 136]];
  return (
    <svg className="tb-square" viewBox="0 0 180 180" aria-hidden="true">
      {sides.map((d, i) => <path key={i} d={d} className={at === i ? 'is-on' : ''} data-dir={steps[i].dir} />)}
      {steps.map((s, i) => <text key={i} x={label[i][0]} y={label[i][1]} textAnchor="middle" className={at === i ? 'is-on' : ''}>{say(DIR[s.dir], lang)}</text>)}
    </svg>
  );
}

/** 1分間の呼吸を自分で数える。良し悪しは出さず、どこにも保存しない。 */
function Observe({ lang }: { lang: Lang }) {
  const [endAt, setEndAt] = useState<number | null>(null);
  const [left, setLeft] = useState(60);
  useEffect(() => {
    if (endAt === null) return undefined;
    const tick = () => setLeft(Math.max(0, Math.ceil((endAt - Date.now()) / 1000)));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [endAt]);
  const running = endAt !== null && left > 0;
  return (
    <div className="tb-try">
      {running ? (
        <>
          <p className="tb-now"><b>{left}</b>{say(UI.counting, lang)} {left}</p>
          <button type="button" onClick={() => { setEndAt(null); setLeft(60); }}>{say(UI.quit, lang)}</button>
        </>
      ) : (
        <>
          <p role="status">{endAt !== null && say(UI.done, lang)}</p>
          <button type="button" className="tb-main" onClick={() => { setLeft(60); setEndAt(Date.now() + 60_000); }}>{say(UI.count, lang)}</button>
        </>
      )}
      <div className="tb-record">
        <label>{say(UI.times, lang)}<input type="number" inputMode="numeric" min={0} max={120} autoComplete="off" /></label>
        <label>{say(UI.posture, lang)}<input type="text" autoComplete="off" /></label>
        <label className="is-wide">{say(UI.before, lang)}<input type="text" autoComplete="off" /></label>
      </div>
      <p className="tb-hint">{say(UI.local, lang)}</p>
    </div>
  );
}

function Practice({ block, lang, note, page }: { block: Extract<Block, { type: 'practice' }>; lang: Lang; note: NoteSize; page: string }) {
  const [at, setAt] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  const step = at === null ? null : block.steps[at];
  const dirLabel = (d: PracticeStep['dir']) => say(DIR[d], lang);
  return (
    <>
      <div className="tb-practice-head">
        {block.media && block.alt && <Picture name={block.media} alt={say(block.alt, lang)} />}
        <p>{say(block.text, lang)}</p>
      </div>
      {block.visual === 'square' && <Square at={at ?? -1} steps={block.steps} lang={lang} />}
      <SafetyNote lang={lang} size={note} avoid={block.avoid} page={page} />
      <ol className="tb-steps">
        {block.steps.map((s, i) => (
          <li key={i} data-on={at === i || undefined}><b data-dir={s.dir}>{dirLabel(s.dir)}</b><span>{say(s.text, lang)}</span></li>
        ))}
      </ol>
      <p className="tb-dose"><b>{say(UI.dose, lang)}</b> {say(block.dose, lang)}</p>
      <div className="tb-try" ref={panel}>
        {step === null ? (
          <button type="button" className="tb-main" onClick={() => setAt(0)}>{say(UI.start, lang)}</button>
        ) : (
          <>
            {block.visual === 'nostril'
              ? <Nostril step={step} lang={lang} />
              : block.visual === 'wave' && <span key={at} className="tb-orb" data-dir={step.dir} aria-hidden="true" />}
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

/** 赤い字は「119番」だけに使う。 */
function Red({ text }: { text: string }) {
  return <>{text.split(/(119番|119(?= in Japan))/).map((t, i) => (i % 2 ? <strong key={i} className="tb-119">{t}</strong> : t))}</>;
}

/** すぐ119番へ連絡する目安の一覧。安全ガイドと、体のサインを学ぶページ（4-9）に出す。 */
function Emergency({ lang }: { lang: Lang }) {
  return (
    <div className="tb-emergency">
      <p><b>{say(SAFETY.call, lang)}</b></p>
      <ul>{SAFETY.emergency[lang].map((s) => <li key={s}>{s}</li>)}</ul>
      <p>{say(SAFETY.unsure, lang)}</p>
    </div>
  );
}

/** 教科書の中のほかのページへの案内。印刷では、ページ番号の入る場所を用意する（番号は、1冊のPDFにまとめるときに入れる）。 */
function PageRef({ to, children }: { to: string; children: ReactNode }) {
  return <a className="tb-ref" href={`#${to}`}>{children}<span className="tb-refno" data-ref={to} /></a>;
}

function GuideLink({ lang }: { lang: Lang }) {
  return <p className="tb-guidelink"><PageRef to="safety">{say(REVISION.note.guide, lang)}</PageRef></p>;
}

/** 共通の注意。はじめの練習の直前に、ページに1回だけ出す。折りたたまない。 */
function CommonNote({ lang }: { lang: Lang }) {
  const n = REVISION.note;
  return (
    <section className="tb-block" id="tb-common" data-tone="care">
      <h2>{say(n.title, lang)}</h2>
      <p>{say(n.easy, lang)}</p><p>{say(n.stop, lang)}</p><p><Red text={say(n.call, lang)} /></p><p>{say(n.ask, lang)}</p>
      <GuideLink lang={lang} />
    </section>
  );
}

/** それぞれの練習の、手順のすぐ前に出す案内。どれを出すかは textbook.ts の noteFor で決める。 */
function SafetyNote({ lang, size, avoid, page }: { lang: Lang; size: NoteSize; avoid?: Text; page: string }) {
  const n = REVISION.note;
  if (size === 'line') return <div className="tb-line"><p><b>{say(n.title, lang)}</b><br />{say(REVISION.moveNote.includes(page) ? n.move : n.watch, lang)}</p><GuideLink lang={lang} /></div>;
  const link = (
    <a className="tb-ref" href={`#${page}`} onClick={(e) => { e.preventDefault(); document.querySelector(size === 'hold' ? '[data-block=ask]' : '#tb-common')?.scrollIntoView(); }}>
      {say(size === 'hold' ? n.holdLink : n.commonLink, lang)}<span className="tb-refno" data-ref="common" data-page={page} />
    </a>
  );
  if (size === 'first' && !avoid) return null;
  return (
    <div className="tb-stopnote" data-size={size}>
      {avoid && <p><b>{say(UI.avoid, lang)}</b> {say(avoid, lang)}</p>}
      {size === 'hold' && <><p>{say(n.stop, lang)}</p><p><Red text={say(n.call, lang)} /></p></>}
      {size === 'ref' && <p>{say(n.common, lang)}</p>}
      {size !== 'first' && <p className="tb-guidelink">{link}</p>}
    </div>
  );
}

/** 教科書の冒頭に置く、共通の安全ガイド。どのページからも1回で開ける。 */
export function SafetyGuide({ lang }: { lang: Lang }) {
  const g = REVISION.guide;
  const [first, call, rest] = SAFETY.then.map((t) => say(t, lang));
  return (
    <article className="tb-guide">
      <header className="tb-hero"><div><h1>{say(g.title, lang)}</h1><p className="tb-lead">{say(g.lead, lang)}</p></div></header>
      <div className="tb-body">
        <section className="tb-block" data-tone="care"><h2>1. {say(g.before, lang)}</h2><p>{say(SAFETY.ask, lang)}</p><p>{say(g.own, lang)}</p>
          <p className="tb-guidelink">{['6-13', '17-3'].map((id) => <PageRef key={id} to={id}>{say(PAGES.find((p) => p.id === id)!.title, lang)}</PageRef>)}</p></section>
        <section className="tb-block" data-tone="care"><h2>2. {say(g.stop, lang)}</h2><p>{say(g.stopLead, lang)}</p>
          <ul className="tb-signs">{SAFETY.stop[lang].map((s) => <li key={s}>{s}</li>)}</ul>
          <p>{first}</p><p><Red text={call} /></p><p>{rest}</p></section>
        <section className="tb-block" data-tone="urgent"><h2>3. {say(g.emergency, lang)}</h2><Emergency lang={lang} /><p>{say(g.number, lang)}</p></section>
        <section className="tb-block" data-tone="science"><h2>4. {say(g.doctor, lang)}</h2><p>{say(g.doctorPages, lang)}</p>
          <ul className="tb-reflist">{REVISION.doctorRefs.map((r) => <li key={r.page}>{say(r.text, lang)} <PageRef to={r.page}>{r.page}</PageRef></li>)}</ul></section>
        <footer className="tb-sources"><h2>{say(UI.sources, lang)}</h2><ul>{SAFETY.sources.map((id) => <li key={id}><a href={SOURCES[id].url!} target="_blank" rel="noreferrer">{SOURCES[id].title}</a></li>)}</ul></footer>
      </div>
    </article>
  );
}

function BlockView({ block, lang, tone, note, page }: { block: Block; lang: Lang; tone: Tone; note: NoteSize | null; page: string }) {
  const label = block.label ?? TONE[tone];
  const heading = block.type === 'check' ? say(UI.check, lang) : say(block.heading, lang);
  return (
    <section className="tb-block" data-type={block.type} data-block={block.id} data-tone={tone} data-manager={block.levels.includes(1) ? undefined : true}>
      {!block.levels.includes(1) && <span className="tb-badge">{say(UI.managerOnly, lang)}</span>}
      {label && <span className="tb-label">{say(label, lang)}</span>}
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
      {block.type === 'emergency' && <><p>{say(block.text, lang)}</p><Emergency lang={lang} /></>}
      {block.type === 'note' && (
        <>
          {block.media && block.alt && <Picture className="tb-picture" name={block.media} alt={say(block.alt, lang)} />}
          {block.caption && <p className="tb-caption">{say(block.caption, lang)}</p>}
          {say(block.text, lang).split('\n').map((t) => <p key={t}><Red text={t} /></p>)}
          {block.to && <p className="tb-guidelink"><PageRef to={block.to}>{say(PAGES.find((p) => p.id === block.to)!.title, lang)}</PageRef></p>}
        </>
      )}
      {block.type === 'flow' && <><SafetyNote lang={lang} size={note!} page={page} /><Flow steps={block.steps} lang={lang} /></>}
      {block.type === 'practice' && <Practice block={block} lang={lang} note={note!} page={page} />}
      {block.type === 'observe' && <><SafetyNote lang={lang} size={note!} page={page} /><p>{say(block.text, lang)}</p><Observe lang={lang} /></>}
      {block.type === 'check' && <Check block={block} lang={lang} />}
    </section>
  );
}

/** 教科書の1ページ。確認用の画面と、受験者が読む画面の両方で使う。 */
export function PageArticle({ page, level, lang, notes }: { page: TextbookPage; level: Level; lang: Lang; notes?: boolean }) {
  const hook = REVISION.hooks[page.id];
  const blocks = blocksFor(page, level);
  const common = commonBefore(page, blocks);
  const leadAfter = REVISION.leadAfter[page.id];
  const lead = <p className="tb-lead">{say(page.lead, lang)}</p>;
  return (
    <>
      <article>
        {/* 問いかけは、答えを含む説明より先に出す。 */}
        <header className="tb-hero" data-picture={page.hero ? true : undefined}>
          <div>
            <p className="tb-chapter">{say(page.chapter, lang)}</p>
            <h1>{say(page.title, lang)}</h1>
            <aside className="tb-hook"><b>{say(hook.label, lang)}</b>{say(hook.text, lang).split('\n').map((t) => <p key={t}>{t}</p>)}</aside>
            {!leadAfter && lead}
          </div>
          {page.hero && page.heroAlt && <Picture name={page.hero} alt={say(page.heroAlt, lang)} />}
        </header>
        <div className="tb-body">
          {blocks.map((b) => (
            <Fragment key={b.id}>
              {common === b.id && <CommonNote lang={lang} />}
              <BlockView block={b} lang={lang} tone={toneOf(page, b)} note={noteFor(page, b, blocks)} page={page.id} />
              {leadAfter === b.id && lead}
            </Fragment>
          ))}
          {notes && legacy.some((x) => x.page === page.id) && (
            <details className="tb-legacy" lang="ja">
              <summary>以前の図版で学んだ方へ：変わったところ</summary>
              <ul>{legacy.filter((x) => x.page === page.id).map((x) => <li key={x.old}><b>以前の図版 {x.old}</b><span>{x.was}</span><span>→ {x.now}</span></li>)}</ul>
              <p>呼吸検定は、このページの内容から出題します。</p>
            </details>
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
      {/* 1ページだけを印刷して配っても、緊急時の対応が分かるように、最後に安全ガイドを付ける（画面には出さない）。 */}
      <div className="tb-printguide"><SafetyGuide lang={lang} /></div>
    </>
  );
}

export function TextbookPreview() {
  const [pageId, setPageId] = useState(() => PAGES.find((p) => `#${p.id}` === window.location.hash)?.id ?? PAGES[0].id);
  const [level, setLevel] = useState<Level>(1);
  const [lang, setLang] = useState<Lang>('ja');
  const [drill, setDrill] = useState(false);
  const [guide, setGuide] = useState(() => window.location.hash === '#safety');
  const open = (id: string) => { if (id === 'safety') setGuide(true); else { setGuide(false); setPageId(id); } setDrill(false); window.scrollTo(0, 0); };
  // 本文の中の案内（安全ガイド、ほかのページ）は、アドレスの # で開く。
  useEffect(() => {
    const read = () => { const id = window.location.hash.slice(1); if (id === 'safety' || PAGES.some((p) => p.id === id)) open(id); };
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const page = PAGES.find((p) => p.id === pageId) ?? PAGES[0];
  useEffect(() => { document.title = `${say(page.title, lang)}｜${say(BOOK, lang)}`; }, [page, lang]);
  return (
    <main className="tb" data-theme={drill ? 'sky' : page.theme} lang={lang}>
      <div className="tb-bar">
        <p className="tb-draft">{say(APPROVED_PAGE_IDS.has(page.id) ? UI.approved : UI.draft, lang)}</p>
        <nav aria-label={say(BOOK, lang)}>
          <a className="tb-guidebtn" href="#safety" aria-current={guide && !drill ? 'page' : undefined}>{lang === 'ja' ? '安全ガイド' : 'Safety guide'}</a>
          {PAGES.map((p) => (
            <button key={p.id} type="button" aria-current={!drill && !guide && p.id === page.id ? 'page' : undefined} onClick={() => { window.location.hash = p.id; open(p.id); }}>{p.id}</button>
          ))}
          <button type="button" aria-current={drill ? 'page' : undefined} onClick={() => { setDrill(true); window.scrollTo(0, 0); }}>{lang === 'ja' ? 'ドリル' : 'Drill'}</button>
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
      {drill ? <TextbookDrill key={lang} lang={lang} onOpenPage={open} /> : guide ? <SafetyGuide lang={lang} /> : <PageArticle key={page.id} page={page} level={level} lang={lang} notes />}
    </main>
  );
}
