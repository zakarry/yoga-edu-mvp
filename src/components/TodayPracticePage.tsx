import { useEffect, useRef, useState } from 'react';
import { BreathworkExperience } from './ResultPage';
import { getCatalogEntry } from '../lib/poseCatalog';
import { buildAsanaCues } from '../lib/asanaCueBuilder';
import { createPracticeAudioRuntime, type PracticeCue, type RuntimeEvent } from '../lib/practiceAudioRuntime';
import { unlockAudioContext } from '../lib/voiceGuide';
import { SusokukanSession, type SusokukanState, SUSOKUKAN_TOTAL_SEC, SUSOKUKAN_AUDIO } from '../lib/susokukanSession';
import { buildSukshmaCues, buildTodaySteps, TODAY_NEXT_TEXT, type TodayStep } from '../lib/todayPractice';

/**
 * 今日の実践: 微細な運動 → アーサナ → 完全呼吸 → Box Breathing → 数息観, one after another.
 * After each step a recorded "次は…" line plays and the next step starts by itself.
 */
export function TodayPracticePage({ asanaId, focusLabel, onBackHome, onFinished }: {
  asanaId: string;
  focusLabel?: string;
  onBackHome: () => void;
  onFinished?: () => void;
}) {
  const steps = buildTodaySteps(asanaId);
  // -1: not started; steps.length: all done
  const [index, setIndex] = useState(-1);
  const [announcing, setAnnouncing] = useState(false);
  // Phones only let a sound player start from a tap. 数息観 uses its own player, so it is unlocked by the 始める tap
  // (played silently and paused) and handed to the 数息観 step minutes later.
  const susokuAudio = useRef<HTMLAudioElement | null>(null);
  const start = () => {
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

  const goNext = (from: number) => {
    const next = from + 1;
    if (next >= steps.length) { setIndex(steps.length); onFinished?.(); return; }
    setAnnouncing(true);
    setIndex(next);
  };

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
          <button type="button" className="primary-button top-today-start" onClick={start}>始める</button>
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
          <p className="today-practice-note">微細な運動から瞑想まで、今日の実践が終わりました。</p>
          <button type="button" className="primary-button top-today-start" onClick={onBackHome}>ホームに戻る</button>
        </section>
      </div>
    );
  }

  const step = steps[index];
  return (
    <div className="page-shell today-practice-shell">
      <div className="today-practice-progress" aria-label={`${steps.length}つ中 ${index + 1}つ目`}>
        {steps.map((s, i) => <span key={s.id} className={`today-practice-dot ${i < index ? 'is-done' : i === index ? 'is-current' : ''}`} />)}
      </div>
      <div className="today-practice-head">
        <strong>{index + 1}. {step.label}</strong>
        <div className="today-practice-head-actions">
          {/* 電車の中など、今できないものは飛ばして次へ進める */}
          <button type="button" className="ghost-button" onClick={() => goNext(index)}>とばす</button>
          <button type="button" className="ghost-button" onClick={onBackHome}>やめる</button>
        </div>
      </div>
      {announcing && step.nextAudioKey ? (
        <Announce key={`announce-${index}`} audioKey={step.nextAudioKey} onDone={() => setAnnouncing(false)} />
      ) : (
        <StepRunner key={`step-${index}`} step={step} susokuAudio={susokuAudio.current} onComplete={() => goNext(index)} />
      )}
    </div>
  );
}

function StepRunner({ step, susokuAudio, onComplete }: { step: TodayStep; susokuAudio: HTMLAudioElement | null; onComplete: () => void }) {
  if (step.kind === 'breath') {
    return <section className="panel today-practice-step" data-testid={`today-step-${step.id}`}><BreathworkExperience entryId={step.id} onComplete={onComplete} /></section>;
  }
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
  const { subtitle, remaining } = useRuntime(step.id, cues, total, onComplete);
  return (
    <section className="panel today-practice-step" data-testid={`today-step-${step.id}`}>
      {entry?.image && <img className="today-practice-image" src={entry.image} alt={entry.nameJa} />}
      {remaining !== null && <span className="today-practice-timer">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span>}
      <p className="today-practice-subtitle" aria-live="polite">{subtitle}</p>
    </section>
  );
}

function useRuntime(practiceId: string, cues: PracticeCue[], totalSec: number | undefined, onComplete: () => void) {
  const [subtitle, setSubtitle] = useState('');
  const [remaining, setRemaining] = useState<number | null>(totalSec ?? null);
  const doneRef = useRef(onComplete);
  doneRef.current = onComplete;
  useEffect(() => {
    const runtime = createPracticeAudioRuntime();
    runtime.setSource('practice_audio_runtime');
    let finished = false;
    const finish = () => { if (finished) return; finished = true; doneRef.current(); };
    runtime.addListener((e: RuntimeEvent) => {
      if (e.type === 'subtitle') setSubtitle(e.subtitle ?? '');
      else if (e.type === 'cueStart') { const c = cues[e.cueIndex ?? 0]; if (c?.type === 'voice') setSubtitle(c.displayText ?? ''); }
      else if (e.type === 'complete' || (e.type === 'stateChange' && e.state === 'completed')) finish();
    });
    const started = performance.now();
    const tick = totalSec ? window.setInterval(() => setRemaining(Math.max(0, Math.round(totalSec - (performance.now() - started) / 1000))), 500) : null;
    runtime.start({ practiceId, cues, totalDurationSec: totalSec });
    return () => { if (tick) window.clearInterval(tick); runtime.dispose(); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return { subtitle, remaining };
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
export function SingleAsanaPractice({ asanaId, onPickAnother, onBackHome }: { asanaId: string; onPickAnother: () => void; onBackHome: () => void }) {
  const [done, setDone] = useState(false);
  const entry = getCatalogEntry(asanaId);
  if (!entry) return null;
  const step: TodayStep = { kind: 'asana', id: entry.id, label: entry.nameJa, minutesLabel: `${entry.defaultDurationMin}分` };
  if (done) {
    return (
      <div className="page-shell today-practice-shell">
        <section className="panel today-practice-intro" data-testid="single-asana-done">
          <span className="top-today-kicker">アーサナだけ</span>
          <h1 className="top-today-title">お疲れさまでした</h1>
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
      <CueStep step={step} onComplete={() => setDone(true)} />
    </div>
  );
}
