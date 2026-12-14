import { useEffect, useRef, useState } from 'react';

/**
 * 音を出さずに進む実践。プレゼン前や試験前など、人のいる場所で使う。
 * 音声の部品（BreathworkExperience・SusokukanStep）は共通で音声案内を流すため、ここでは使わない。
 * 画面の表示と秒数だけで進める。
 */

const BOX_PHASES = [
  { label: '吸う', seconds: 4 },
  { label: '止める', seconds: 4 },
  { label: '吐く', seconds: 4 },
  { label: '止める', seconds: 4 },
] as const;

const BOX_ROUNDS = 4;
const PHASE_SECONDS = 4;
const ROUND_SECONDS = BOX_PHASES.length * PHASE_SECONDS;
const BOX_TOTAL = BOX_ROUNDS * ROUND_SECONDS;

/** クンバカ（Box Breathing）を4秒ずつ4巡。音は出さない。経過秒だけを持ち、表示はそこから計算する。 */
export function QuietBoxStep({ onComplete }: { onComplete: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  const [paused, setPaused] = useState(false);
  const doneRef = useRef(false);

  useEffect(() => {
    if (paused) return;
    const timer = window.setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => window.clearInterval(timer);
  }, [paused]);

  useEffect(() => {
    if (elapsed >= BOX_TOTAL && !doneRef.current) {
      doneRef.current = true;
      onComplete();
    }
  }, [elapsed, onComplete]);

  const capped = Math.min(elapsed, BOX_TOTAL - 1);
  const round = Math.floor(capped / ROUND_SECONDS) + 1;
  const phase = Math.floor((capped % ROUND_SECONDS) / PHASE_SECONDS);
  const left = PHASE_SECONDS - (capped % PHASE_SECONDS);

  return (
    <section className="panel today-practice-step quiet-step" data-testid="quiet-step-box">
      <p className="quiet-step-count">{round} / {BOX_ROUNDS} 巡</p>
      <p className="quiet-step-phase" data-testid="quiet-step-phase">{BOX_PHASES[phase].label}</p>
      <p className="quiet-step-seconds" data-testid="quiet-step-seconds">{left}</p>
      <p className="quiet-step-note">
        4秒ずつ、吸う・止める・吐く・止めるを繰り返します。息は鼻から。苦しければ秒数を短くするか、止めるのをやめて吸う・吐くだけにします。
      </p>
      <div className="hero-actions wrap">
        <button type="button" className="secondary-button" onClick={() => setPaused((p) => !p)}>
          {paused ? '再開する' : '一時停止'}
        </button>
        <button type="button" className="text-link-button" onClick={onComplete}>次へ</button>
      </div>
    </section>
  );
}

const SUSOKUKAN_SECONDS = 120;

/** 数息観を2分。音は出さず、吐くたびに自分で数える。 */
export function QuietSusokukanStep({ onComplete }: { onComplete: () => void }) {
  const [left, setLeft] = useState(SUSOKUKAN_SECONDS);
  const [paused, setPaused] = useState(false);
  const doneRef = useRef(false);

  useEffect(() => {
    if (paused || doneRef.current) return;
    const timer = window.setInterval(() => {
      setLeft((prev) => {
        if (prev > 1) return prev - 1;
        doneRef.current = true;
        window.setTimeout(onComplete, 0);
        return 0;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [paused, onComplete]);

  const mm = String(Math.floor(left / 60));
  const ss = String(left % 60).padStart(2, '0');

  return (
    <section className="panel today-practice-step quiet-step" data-testid="quiet-step-susokukan">
      <p className="quiet-step-count">残り {mm}:{ss}</p>
      <p className="quiet-step-phase">吐きながら、ひとつ</p>
      <p className="quiet-step-note">
        息を吐くたびに、心の中で「ひとつ」「ふたつ」と十まで数え、十まで行ったらまた一に戻ります。
        数を忘れても気にせず、気づいたところから数え直します。目は閉じても、伏し目のままでもかまいません。
      </p>
      <div className="hero-actions wrap">
        <button type="button" className="secondary-button" onClick={() => setPaused((p) => !p)}>
          {paused ? '再開する' : '一時停止'}
        </button>
        <button type="button" className="text-link-button" onClick={onComplete}>次へ</button>
      </div>
    </section>
  );
}
