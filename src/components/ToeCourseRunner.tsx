import { useEffect, useRef, useState } from 'react';
import { toeCourseTotalSec, type ToeCourse } from '../data/toeYoga';

/** 足指yogaのコースを、音声なしで、画面の案内と秒数で進める。 */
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
  const remaining = Math.max(0, total - elapsed);
  return (
    <section className="panel today-practice-step" data-testid={testId}>
      <span className="today-practice-timer">{Math.floor(remaining / 60)}:{String(remaining % 60).padStart(2, '0')}</span>
      <strong className="toe-step-title">{current + 1}／{course.parts.length}　{part.title}</strong>
      <p className="today-practice-subtitle" aria-live="polite">{part.how}</p>
      <img className="today-practice-image toe-step-image" src={part.image} alt="" width={1200} height={700} />
      <p className="toe-step-note">{course.environment}{course.cautions[0]}</p>
      <p className="toe-step-note">{course.basis}</p>
    </section>
  );
}
