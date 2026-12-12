import { useEffect, useRef, type ReactNode } from 'react';

/** Calls onDone once when the practice inside shows its completion mark. Lets a finished practice be recorded
 * without changing the practice screens themselves. */
export function PracticeDoneWatcher({ doneSelector, onDone, children }: { doneSelector: string; onDone: () => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement | null>(null);
  const cb = useRef(onDone);
  cb.current = onDone;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let wasDone = !!el.querySelector(doneSelector);
    const observer = new MutationObserver(() => {
      const isDone = !!el.querySelector(doneSelector);
      if (isDone && !wasDone) cb.current();
      wasDone = isDone;
    });
    observer.observe(el, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [doneSelector]);
  return <div ref={box}>{children}</div>;
}
