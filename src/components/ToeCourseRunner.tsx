import { useEffect, useRef, useState } from 'react';
import { getToePractice, toeCourseTotalSec, type ToeCourse } from '../data/toeYoga';

/**
 * 足指yogaのコースを、音声なしで、画面の案内と秒数で進める。
 * 工程図は文字を含まないので、見出し・説明は画面側の文字として出す。
 */
export function ToeCourseRunner({ course, onComplete, testId }: { course: ToeCourse; onComplete: () => void; testId: string }) {
  const total = toeCourseTotalSec(course);
  const [elapsed, setElapsed] = useState(0);
  const doneRef = useRef(onComplete);
  doneRef.current = onComplete;
  useEffect(() => {
    const started = performance.now();
    const tick = window.setInterval(() => setElapsed(Math.floor((performance.now() - started) / 1000)), 250);
    return () => window.clearInterval(tick);
  }, []);
  const finished = elapsed >= total;
  useEffect(() => { if (finished) doneRef.current(); }, [finished]);

  let acc = 0;
  let current = course.parts.length - 1;
  for (let i = 0; i < course.parts.length; i += 1) {
    if (elapsed < acc + course.parts[i].sec) { current = i; break; }
    acc += course.parts[i].sec;
  }
  const part = course.parts[current];
  // この工程に入ってからの秒数で、分割された図を順に出す。
  const into = Math.max(0, elapsed - (current === 0 ? 0 : course.parts.slice(0, current).reduce((s, p) => s + p.sec, 0)));
  const frames = getToePractice(part.practiceId)?.frames ?? [];
  const frame = frames.length > 0
    ? frames[Math.min(frames.length - 1, Math.floor(into / (part.sec / frames.length)))]
    : null;
  const remaining = Math.max(0, total - elapsed);

  return (
    <section className="panel today-practice-step toe-runner" data-testid={testId}>
      <span className="today-practice-timer">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span>
      <strong className="toe-step-title">{current + 1}／{course.parts.length}　{part.title}</strong>
      {frame && <img className="toe-frame-image" src={frame.image} alt={frame.alt} />}
      <p className="today-practice-subtitle" aria-live="polite">{part.how}</p>
      {frame && <p className="toe-frame-view">{frame.viewNote}</p>}
      <p className="toe-step-note">{course.environment}{course.cautions[0]}</p>
      <p className="toe-step-note">{course.basis}</p>
    </section>
  );
}
