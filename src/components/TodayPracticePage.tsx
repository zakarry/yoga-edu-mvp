import { useEffect, useRef, useState } from 'react';
import { BreathworkExperience } from './ResultPage';
import { PracticeFitAsk } from './PracticeFitAsk';
import { getCatalogEntry } from '../lib/poseCatalog';
import { buildAsanaCues } from '../lib/asanaCueBuilder';
import { createPracticeAudioRuntime, type PracticeCue, type RuntimeEvent } from '../lib/practiceAudioRuntime';
import { unlockAudioContext } from '../lib/voiceGuide';
import { useAuth } from '../lib/auth';
import { recordPractice, saveAsanaAnswer, canRememberTaste, type RecordedType } from '../lib/practiceRecord';
import { asanaActualSec, asanaMinutesLabel, type AsanaAnswer, type AsanaTaste } from '../lib/todayPractice';
import { SusokukanSession, type SusokukanState, SUSOKUKAN_TOTAL_SEC, SUSOKUKAN_AUDIO } from '../lib/susokukanSession';
import { QuietBoxStep, QuietSusokukanStep } from './QuietStep';
import { DEFAULT_TODAY_BREATH_ID, buildSeatedSteps, buildSituationSteps, buildSukshmaCues, buildTodaySteps, situationMudraId, sukshmaImageForCue, todayMudraId, SEATED_MEDITATIONS, SITUATION_PROGRAMS, TODAY_NEXT_TEXT, type SeatedMeditationId, type SituationProgramId, type TodayStep } from '../lib/todayPractice';
import { getMeditationEntry } from '../lib/meditationCatalog';
import { getBreathworkEntry } from '../lib/breathworkCatalog';
import { buildMeditationCues } from '../lib/meditationCueBuilder';
import { TRAIN_TOE_COURSE } from '../data/toeYoga';
import { ToeCourseRunner } from './ToeCourseRunner';
import { getMudra } from '../data/mudras';

/**
 * 今日の実践: 微細な運動 → アーサナ → 完全呼吸 → Box Breathing → 数息観, one after another.
 * After each step a recorded "次は…" line plays and the next step starts by itself.
 */
export function TodayPracticePage({ asanaId: asanaIdNow, focusLabel, onBackHome, onFinished, onTasteChange, onOpenBandha, startSeated, startProgram, chosenBreathId }: {
  asanaId: string;
  focusLabel?: string;
  onBackHome: () => void;
  onFinished?: () => void;
  /** Called after the member answers the one question about today's asana. */
  onTasteChange?: (taste: AsanaTaste) => void;
  /** 電車yogaの組み立て画面から、バンダの紹介ページを開く。 */
  onOpenBandha?: () => void;
  /** ホームの「電車yoga」などから開いたとき：電車yogaの組み立て画面から始める。 */
  startSeated?: boolean;
  /** ムドラのページなどから開いたとき：場面から選ぶ流れの組み立て画面から始める。 */
  startProgram?: SituationProgramId | null;
  /** 2026-12-20: 診断でその人に選ばれた呼吸。3番目の呼吸をこれに替えられる。 */
  chosenBreathId?: string | null;
}) {
  // The asana is fixed when the page opens: answering the question at the end changes the NEXT recommendation, not this screen.
  const [asanaId] = useState(asanaIdNow);
  // 電車yoga: 座ったまま、呼吸と瞑想だけを行う。
  const [seated, setSeated] = useState(false);
  const [seatedSetup, setSeatedSetup] = useState(!!startSeated);
  const [seatedMeditation, setSeatedMeditation] = useState<SeatedMeditationId>('susokukan-5min');
  // 場面から選ぶ流れ（大事な本番前・静かな場所）。null のときは今日の実践か電車yoga。
  const [program, setProgram] = useState<SituationProgramId | null>(null);
  const [programSetup, setProgramSetup] = useState<SituationProgramId | null>(startProgram ?? null);
  // 3番目の呼吸。押さなければ完全呼吸のまま（これまでと同じ）。
  const [breathId, setBreathId] = useState<string>(DEFAULT_TODAY_BREATH_ID);
  const chosenBreath = chosenBreathId && chosenBreathId !== DEFAULT_TODAY_BREATH_ID ? getBreathworkEntry(chosenBreathId) : null;
  const steps = program ? buildSituationSteps(program, seatedMeditation)
    : seated ? buildSeatedSteps(asanaId, seatedMeditation) : buildTodaySteps(asanaId, breathId);
  // -1: not started; steps.length: all done
  const [index, setIndex] = useState(-1);
  const [announcing, setAnnouncing] = useState(false);
  // Phones only let a sound player start from a tap. 数息観 uses its own player, so it is unlocked by the 始める tap
  // (played silently and paused) and handed to the 数息観 step minutes later.
  const susokuAudio = useRef<HTMLAudioElement | null>(null);
  const start = (seatedMode = false, programMode: SituationProgramId | null = null) => {
    setSeated(seatedMode);
    setProgram(programMode);
    unlockAudioContext();
    try {
      const audio = new Audio(SUSOKUKAN_AUDIO);
      audio.preload = 'auto';
      audio.muted = true;
      const unmute = () => { audio.pause(); audio.currentTime = 0; audio.muted = false; };
      void audio.play().then(unmute, () => { audio.muted = false; });
      susokuAudio.current = audio;
    } catch {
      susokuAudio.current = null;
    }
    setIndex(0);
  };

  const auth = useAuth();
  const [asanaDone, setAsanaDone] = useState(false);
  // 2026-12-19: この回に残した記録。最後に一度だけ「どうでしたか？」を聞き、
  // 同じ答えをこの回の記録すべてに書く。実践ごとに聞くとうるさい。
  const [fitLogIds, setFitLogIds] = useState<string[]>([]);
  // A step that ran to its end is recorded; 「とばす」 records nothing.
  const recorded = useRef(new Set<number>());
  const completeStep = (from: number) => {
    if (recorded.current.has(from)) return; // a repeated completion never records twice
    recorded.current.add(from);
    const done = steps[from];
    const type: RecordedType | null = done.kind === 'asana' ? 'asana'
      : done.kind === 'breath' || done.kind === 'quiet-box' ? 'pranayama'
      : done.kind === 'meditation' || done.kind === 'quiet-susokukan' ? 'dhyana' : null;
    if (type) {
      const minutes = done.kind === 'asana' ? Math.max(1, Math.round(asanaActualSec(done.id) / 60)) : parseInt(done.minutesLabel.replace(/[^0-9]/g, ''), 10) || 1;
      void recordPractice(auth, { type, name: done.kind === 'asana' ? getCatalogEntry(done.id)?.nameJa ?? done.label : done.label, durationMin: minutes })
        .then(({ logId }) => { if (logId) setFitLogIds((prev) => [...prev, logId]); });
    }
    if (done.kind === 'asana') setAsanaDone(true);
    goNext(from);
  };
  const goNext = (from: number) => {
    const next = from + 1;
    if (next >= steps.length) { setIndex(steps.length); onFinished?.(); return; }
    setAnnouncing(true);
    setIndex(next);
  };

  if (index === -1 && programSetup) {
    const info = SITUATION_PROGRAMS.find((x) => x.id === programSetup)!;
    const programSteps = buildSituationSteps(programSetup, seatedMeditation);
    return (
      <div className="page-shell today-practice-shell">
        <section className="panel today-practice-intro" data-testid={`situation-setup-${programSetup}`}>
          <span className="top-today-kicker">{info.label}</span>
          <h1 className="top-today-title">{info.place}</h1>
          <ol className="today-practice-list">
            {programSteps.map((s2, i) => {
              const mudraId = situationMudraId(s2);
              const mudra = mudraId ? getMudra(mudraId) : null;
              return (
                <li key={s2.id}>
                  <span className="today-practice-num">{i + 1}</span>
                  <span className="today-practice-label">{s2.label}{mudra ? `（${mudra.nameJa}）` : ''}</span>
                  <span className="today-practice-min">{s2.minutesLabel}</span>
                </li>
              );
            })}
          </ol>
          {programSetup === 'stage' && (
            <fieldset className="train-yoga-choice">
              <legend>瞑想を選ぶ</legend>
              {SEATED_MEDITATIONS.map((m) => (
                <label key={m.id} className={seatedMeditation === m.id ? 'is-active' : ''}>
                  <input type="radio" name="situation-meditation" value={m.id} checked={seatedMeditation === m.id} onChange={() => setSeatedMeditation(m.id)} />
                  {m.nameJa}
                </label>
              ))}
            </fieldset>
          )}
          <button type="button" className="primary-button top-today-start" data-testid="situation-start" onClick={() => start(false, programSetup)}>始める</button>
          <p className="today-practice-note">{info.note}</p>
          <p className="today-practice-note">
            時間がなければ「とばす」で先に進めます。息を止めるのが苦しいときや、気分が悪いときはやめてください。
            胸の痛み、強い息切れ、めまいが続くときは実践をやめ、医師に相談してください。
          </p>
        </section>
        <button type="button" className="text-link-button today-practice-back" onClick={() => { setProgramSetup(null); onBackHome(); }}>戻る</button>
      </div>
    );
  }

  if (index === -1 && seatedSetup) {
    const seatedSteps = buildSeatedSteps(asanaId, seatedMeditation);
    return (
      <div className="page-shell today-practice-shell">
        <section className="panel today-practice-intro" data-testid="train-yoga-setup">
          <span className="top-today-kicker">🚃 電車yoga</span>
          <h1 className="top-today-title">座ったまま、約10分</h1>
          <ol className="today-practice-list">
            {seatedSteps.map((s, i) => (
              <li key={s.id}><span className="today-practice-num">{i + 1}</span><span className="today-practice-label">{s.label}</span><span className="today-practice-min">{s.minutesLabel}</span></li>
            ))}
          </ol>
          <fieldset className="train-yoga-choice">
            <legend>瞑想を選ぶ</legend>
            {SEATED_MEDITATIONS.map((m) => (
              <label key={m.id} className={seatedMeditation === m.id ? 'is-active' : ''}>
                <input type="radio" name="train-yoga-meditation" value={m.id} checked={seatedMeditation === m.id} onChange={() => setSeatedMeditation(m.id)} />
                {m.nameJa}
              </label>
            ))}
          </fieldset>
          <button type="button" className="primary-button top-today-start" onClick={() => start(true)}>始める</button>
          <p className="today-practice-note">足指yogaの1分は音声がありません。画面を見ながら行います。呼吸と瞑想は音声が流れます。</p>
          <p className="today-practice-note">{TRAIN_TOE_COURSE.standing}</p>
          {onOpenBandha && <button type="button" className="text-link-button" data-testid="train-yoga-bandha" onClick={onOpenBandha}>座ったまま、バンダも添えられます（説明を見る）</button>}
        </section>
        <button type="button" className="text-link-button today-practice-back" onClick={() => setSeatedSetup(false)}>今日の実践に戻る</button>
      </div>
    );
  }

  if (index === -1) {
    return (
      <div className="page-shell today-practice-shell">
        <section className="panel today-practice-intro" data-testid="today-practice-intro">
          <span className="top-today-kicker">今日の実践</span>
          <h1 className="top-today-title">{focusLabel ? `伸ばしどころ「${focusLabel}」に合わせて組みました` : '今日の実践'}</h1>
          <ol className="today-practice-list">
            {steps.map((s, i) => (
              <li key={s.id}><span className="today-practice-num">{i + 1}</span><span className="today-practice-label">{s.label}</span><span className="today-practice-min">{s.minutesLabel}</span></li>
            ))}
          </ol>
          {/* 2026-12-20: 3番目の呼吸を選ぶ。診断でその人に選ばれた呼吸があるときだけ出す。 */}
          {chosenBreath && chosenBreath.status === 'active' && (
            <div className="today-breath-choice" data-testid="today-breath-choice">
              <span className="today-breath-choice-label">3番目の呼吸を選べます</span>
              <div className="today-breath-choice-options">
                <button
                  type="button"
                  className={`select-chip ${breathId === DEFAULT_TODAY_BREATH_ID ? 'active' : ''}`}
                  aria-pressed={breathId === DEFAULT_TODAY_BREATH_ID}
                  onClick={() => setBreathId(DEFAULT_TODAY_BREATH_ID)}
                >完全呼吸</button>
                <button
                  type="button"
                  className={`select-chip ${breathId === chosenBreath.id ? 'active' : ''}`}
                  aria-pressed={breathId === chosenBreath.id}
                  onClick={() => setBreathId(chosenBreath.id)}
                >{chosenBreath.nameJa}</button>
              </div>
              <p className="today-breath-choice-note">{chosenBreath.nameJa}は、診断であなたにすすめた呼吸です。</p>
            </div>
          )}
          <button type="button" className="primary-button top-today-start" onClick={() => start()}>始める</button>
          <button type="button" className="secondary-button today-practice-train" data-testid="today-practice-train" onClick={() => setSeatedSetup(true)}>
            <span className="today-practice-train-icon" aria-hidden="true">🚃</span>
            <span className="today-practice-train-text"><strong>電車yoga</strong><small>座ったまま、足指・呼吸・瞑想（約10分）</small></span>
          </button>
          <p className="today-practice-note">音声が流れます。途中で止めたいときは、いつでも「やめる」を押してください。痛みや違和感があるときは無理をしないでください。</p>
        </section>
        <button type="button" className="text-link-button today-practice-back" onClick={onBackHome}>ホームに戻る</button>
      </div>
    );
  }

  if (index >= steps.length) {
    return (
      <div className="page-shell today-practice-shell">
        <section className="panel today-practice-intro" data-testid="today-practice-done">
          <span className="top-today-kicker">今日の実践</span>
          <h1 className="top-today-title">お疲れさまでした</h1>
          <p className="today-practice-note">今日の実践が終わりました。</p>
          {asanaDone && <AsanaQuestion asanaId={asanaId} onTasteChange={onTasteChange} />}
          <PracticeFitAsk logIds={fitLogIds} label="今日のはどうでしたか？（任意）" />
          <button type="button" className="primary-button top-today-start" onClick={onBackHome}>ホームに戻る</button>
        </section>
      </div>
    );
  }

  const step = steps[index];
  return (
    <div className="page-shell today-practice-shell today-practice-running">
      <div className="today-practice-progress" aria-label={`${steps.length}つ中 ${index + 1}つ目`}>
        {steps.map((s, i) => <span key={s.id} className={`today-practice-dot ${i < index ? 'is-done' : i === index ? 'is-current' : ''}`} />)}
      </div>
      <div className="today-practice-head">
        <div className="today-practice-head-title">
          <strong>{step.label}</strong>
          {/* 何番目で、どれくらいかかるかを数字で出す */}
          <span className="today-practice-head-meta" data-testid="today-practice-head-meta">{index + 1} / {steps.length}・{step.minutesLabel}</span>
        </div>
        <div className="today-practice-head-actions">
          {/* 電車の中など、今できないものは飛ばして次へ進める */}
          <button type="button" className="ghost-button" onClick={() => goNext(index)}>とばす</button>
          <button type="button" className="ghost-button" onClick={onBackHome}>やめる</button>
        </div>
      </div>
      {!(announcing && step.nextAudioKey) && <MudraHint step={step} program={program} />}
      {announcing && step.nextAudioKey ? (
        <Announce key={`announce-${index}`} audioKey={step.nextAudioKey} onDone={() => setAnnouncing(false)} />
      ) : (
        <StepRunner key={`step-${index}`} step={step} susokuAudio={susokuAudio.current} onComplete={() => completeStep(index)} />
      )}
    </div>
  );
}

/** 数息観以外の瞑想（マインドフルネス瞑想）。録音済みの案内を、アーサナと同じ音声の仕組みで流す。 */
function MeditationCueStep({ id, onComplete }: { id: string; onComplete: () => void }) {
  const entry = getMeditationEntry(id);
  const cues = entry ? buildMeditationCues(entry) : [];
  const { subtitle, remaining } = useRuntime(id, cues, entry?.durationSec, onComplete);
  return (
    <section className="panel today-practice-step" data-testid={`today-step-${id}`}>
      {remaining !== null && <span className="today-practice-timer">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span>}
      <p className="today-practice-subtitle" aria-live="polite">{subtitle}</p>
    </section>
  );
}

/** 手の形を添えたい人への紹介。添えなくてもよい。 */
function MudraHint({ step, program }: { step: TodayStep; program?: SituationProgramId | null }) {
  const mudra = getMudra(program ? situationMudraId(step) : todayMudraId(step));
  if (!mudra) return null;
  // ナディー・ショーダナの鼻孔の切替、ブラーマリーの顔に添える手は、その呼吸法のやり方そのもの。
  // 「添えなくてもよい」ものと混ぜない。
  const partOfPractice = step.id === 'anuloma-viloma' || step.id === 'brahmari';
  return (
    <aside className="today-practice-mudra" data-testid="today-practice-mudra">
      <img src={mudra.image} alt="" width={1200} height={800} />
      <div>
        <strong>{partOfPractice ? `この呼吸法で使う手の形：${mudra.nameJa}` : `手の形を添えるなら：${mudra.nameJa}`}</strong>
        <p>{mudra.shape}</p>
        <small>
          {partOfPractice
            ? '指に力を入れず、痛みやしびれがあればほどきます。'
            : '添えなくてもかまいません。指に力を入れず、痛みやしびれがあればほどきます。'}
        </small>
      </div>
    </aside>
  );
}

function StepRunner({ step, susokuAudio, onComplete }: { step: TodayStep; susokuAudio: HTMLAudioElement | null; onComplete: () => void }) {
  if (step.kind === 'breath') {
    return <section className="panel today-practice-step" data-testid={`today-step-${step.id}`}><BreathworkExperience entryId={step.id} onComplete={onComplete} /></section>;
  }
  if (step.kind === 'quiet-box') return <QuietBoxStep onComplete={onComplete} />;
  if (step.kind === 'quiet-susokukan') return <QuietSusokukanStep onComplete={onComplete} />;
  if (step.kind === 'toe') return <ToeCourseRunner course={TRAIN_TOE_COURSE} testId="today-step-toe-train" onComplete={onComplete} />;
  if (step.kind === 'meditation' && step.id !== 'susokukan-5min') return <MeditationCueStep id={step.id} onComplete={onComplete} />;
  if (step.kind === 'meditation') return <SusokukanStep audio={susokuAudio} onComplete={onComplete} />;
  return <CueStep step={step} onComplete={onComplete} />;
}

/** Plays one recorded line ("次は…") through the same audio engine, then hands over. */
function Announce({ audioKey, onDone }: { audioKey: string; onDone: () => void }) {
  const text = TODAY_NEXT_TEXT[audioKey] ?? '';
  const cues: PracticeCue[] = [
    { id: 'next', type: 'voice', audioKey, displayText: text, speechText: text },
    { id: 'next-gap', type: 'silence', durationSec: 1 },
    { id: 'next-complete', type: 'complete' },
  ];
  useRuntime(`today-${audioKey}`, cues, undefined, onDone);
  return <section className="panel today-practice-step today-practice-announce" aria-live="polite"><p>{text}</p></section>;
}

/** 微細な運動 and アーサナ: recorded cues through the practice audio engine. */
function CueStep({ step, onComplete }: { step: TodayStep; onComplete: () => void }) {
  const entry = step.kind === 'asana' ? getCatalogEntry(step.id) : undefined;
  const cues = entry ? buildAsanaCues(entry, entry.defaultDurationMin) : buildSukshmaCues();
  const total = entry ? entry.defaultDurationMin * 60 : undefined;
  // The countdown shows how long the guide really takes (立ち木のポーズ runs longer than its catalog minute).
  const { subtitle, remaining, cueId } = useRuntime(step.id, cues, total, onComplete, entry ? asanaActualSec(entry.id) : undefined);
  // 微細な運動は、いまの案内に合う図を出す。図に文字はないので、読み上げは字幕に任せる。
  const sukshmaImage = entry ? null : sukshmaImageForCue(cueId);
  return (
    <section className="panel today-practice-step" data-testid={`today-step-${step.id}`}>
      {entry?.image && <img className="today-practice-image" src={entry.image} alt={entry.nameJa} />}
      {sukshmaImage && <img className="today-practice-image" data-testid="sukshma-image" src={sukshmaImage} alt="" width={1200} height={800} />}
      {remaining !== null && <span className="today-practice-timer">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span>}
      <p className="today-practice-subtitle" aria-live="polite">{subtitle}</p>
    </section>
  );
}

function useRuntime(practiceId: string, cues: PracticeCue[], totalSec: number | undefined, onComplete: () => void, shownSec: number | undefined = totalSec) {
  const [subtitle, setSubtitle] = useState('');
  // いま流れている案内。微細な運動は、これに合わせて図を切り替える。
  const [cueId, setCueId] = useState<string | null>(null);
  const [remaining, setRemaining] = useState<number | null>(shownSec ?? null);
  const doneRef = useRef(onComplete);
  doneRef.current = onComplete;
  useEffect(() => {
    const runtime = createPracticeAudioRuntime();
    runtime.setSource('practice_audio_runtime');
    let finished = false;
    const finish = () => { if (finished) return; finished = true; doneRef.current(); };
    runtime.addListener((e: RuntimeEvent) => {
      if (e.type === 'subtitle') setSubtitle(e.subtitle ?? '');
      else if (e.type === 'cueStart') { const c = cues[e.cueIndex ?? 0]; if (c?.type === 'voice') setSubtitle(c.displayText ?? ''); setCueId(c?.id ?? null); }
      else if (e.type === 'complete' || (e.type === 'stateChange' && e.state === 'completed')) finish();
    });
    const started = performance.now();
    const tick = shownSec ? window.setInterval(() => setRemaining(Math.max(0, Math.round(shownSec - (performance.now() - started) / 1000))), 500) : null;
    runtime.start({ practiceId, cues, totalDurationSec: totalSec });
    return () => { if (tick) window.clearInterval(tick); runtime.dispose(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { subtitle, remaining, cueId };
}

function SusokukanStep({ audio, onComplete }: { audio: HTMLAudioElement | null; onComplete: () => void }) {
  const [state, setState] = useState<SusokukanState>({ status: 'idle', elapsed: 0, subtitle: '' });
  const doneRef = useRef(onComplete);
  doneRef.current = onComplete;
  useEffect(() => {
    // The session clears the player's source when it stops; give it back so the unlocked player can be used again.
    const reuse = audio ? () => { if (!audio.getAttribute('src')) audio.src = SUSOKUKAN_AUDIO; return audio; } : undefined;
    const session = reuse ? new SusokukanSession(setState, reuse) : new SusokukanSession(setState);
    session.start();
    return () => session.dispose();
  }, []);
  useEffect(() => { if (state.status === 'completed') doneRef.current(); }, [state.status]);
  const remaining = Math.max(0, SUSOKUKAN_TOTAL_SEC - Math.floor(state.elapsed));
  return (
    <section className="panel today-practice-step" data-testid="today-step-susokukan-5min">
      <span className="today-practice-timer">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span>
      <p className="today-practice-subtitle" aria-live="polite">{state.status === 'error' ? '音声を再生できませんでした。通信と音量を確認してください。' : state.subtitle || '静かに呼吸を数えます'}</p>
      {state.status === 'error' && <button type="button" className="secondary-button" onClick={() => doneRef.current()}>終える</button>}
    </section>
  );
}

/** ホーム「アーサナだけ」から選んだ一つのアーサナを、今日の実践と同じ録音の案内で行う。 */
export function SingleAsanaPractice({ asanaId, onPickAnother, onBackHome, onTasteChange }: { asanaId: string; onPickAnother: () => void; onBackHome: () => void; onTasteChange?: (taste: AsanaTaste) => void }) {
  // 2026-12-19: 単体のアーサナにも、実践後の一言を置く。
  const [fitLogId, setFitLogId] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const auth = useAuth();
  const entry = getCatalogEntry(asanaId);
  if (!entry) return null;
  const step: TodayStep = { kind: 'asana', id: entry.id, label: entry.nameJa, minutesLabel: asanaMinutesLabel(entry.id) };
  if (done) {
    return (
      <div className="page-shell today-practice-shell">
        <section className="panel today-practice-intro" data-testid="single-asana-done">
          <span className="top-today-kicker">アーサナだけ</span>
          <h1 className="top-today-title">お疲れさまでした</h1>
          <AsanaQuestion asanaId={asanaId} onTasteChange={onTasteChange} />
          <button type="button" className="primary-button top-today-start" onClick={onPickAnother}>ほかのアーサナを選ぶ</button>
        </section>
        <button type="button" className="text-link-button today-practice-back" onClick={onBackHome}>ホームに戻る</button>
      </div>
    );
  }
  return (
    <div className="page-shell today-practice-shell" data-testid="single-asana">
      <div className="today-practice-head">
        <strong>{entry.nameJa}</strong>
        <div className="today-practice-head-actions">
          <button type="button" className="ghost-button" onClick={onPickAnother}>選び直す</button>
          <button type="button" className="ghost-button" onClick={onBackHome}>やめる</button>
        </div>
      </div>
      <CueStep step={step} onComplete={() => { if (done) return; void recordPractice(auth, { type: 'asana', name: entry.nameJa, durationMin: Math.max(1, Math.round(asanaActualSec(entry.id) / 60)) }).then(({ logId }) => setFitLogId(logId)); setDone(true); }} />
      <PracticeFitAsk logId={fitLogId} />
    </div>
  );
}

/** One optional question after an asana. The answer changes the next recommendation; leaving it unanswered changes nothing. */
function AsanaQuestion({ asanaId, onTasteChange }: { asanaId: string; onTasteChange?: (taste: AsanaTaste) => void }) {
  const auth = useAuth();
  const [answer, setAnswer] = useState<AsanaAnswer | null>(null);
  const [saved, setSaved] = useState<boolean | null>(null);
  const name = getCatalogEntry(asanaId)?.nameJa ?? '';
  // A logged-in member who turned 「AI先生に好みと診断を使わせる」 off is not asked: the answer could not be kept.
  if (!canRememberTaste(auth)) return null;
  const choose = (a: AsanaAnswer) => {
    setAnswer(a);
    setSaved(null);
    void saveAsanaAnswer(auth, asanaId, a).then((r) => { setSaved(r.saved); onTasteChange?.(r.taste); });
  };
  return (
    <div className="today-practice-question" data-testid="asana-question">
      <p className="today-practice-question-title">今日のアーサナ「{name}」は、どうでしたか？</p>
      <div className="today-practice-question-row">
        <button type="button" className="select-chip" aria-pressed={answer === 'again'} onClick={() => choose('again')}>またやりたい</button>
        <button type="button" className="select-chip" aria-pressed={answer === 'not_for_me'} onClick={() => choose('not_for_me')}>これは好みではない</button>
      </div>
      <p className="today-practice-note" aria-live="polite">
        {answer === null ? '答えなくても大丈夫です。答えると「先生が覚えていること」に残り、次のおすすめに生かします。'
          : saved === false ? '保存できませんでした。通信を確認して、もう一度お試しください。'
          : answer === 'again' ? '覚えました。次のおすすめに、このアーサナを出します。'
          : '覚えました。このアーサナは、おすすめから外します。'}
      </p>
    </div>
  );
}
