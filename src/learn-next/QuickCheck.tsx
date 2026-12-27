import { useEffect, useRef, useState } from 'react';
import { buildTrial, TRIAL_FIELDS } from '../lib/yogaKentei4';
import breath from './breathCheck.json';

/** 練習問題を出す共通の部品。どの検定の練習でも、同じ形の問題を渡せば使える。正式な試験の問題は渡さない。 */
export interface CheckQuestion { field: string; text: string; choices: string[]; answer: number; why: string }
const breathField = ['しくみ', 'しくみ', '酸素と細胞', '酸素と細胞', '酸素と細胞', 'しくみ', '眠りと声', '眠りと声', 'ヨガと呼吸', '安全'];
export const SETS = {
  yoga: (): CheckQuestion[] => buildTrial().map((q) => ({ field: TRIAL_FIELDS.find((f) => f.id === q.field)!.label, text: q.questionText, choices: q.choices, answer: q.correctIndex, why: `${q.title}：${q.choices[q.correctIndex]}` })),
  breath: (): CheckQuestion[] => breath.map((q, i) => ({ field: breathField[i], text: q.text, choices: q.choices, answer: q.answer, why: q.reasons[q.answer] })),
};
export interface CheckResult { right: number; total: number; fields: { name: string; right: number; total: number }[] }

export function QuickCheck({ questions, onDone }: { questions: CheckQuestion[]; onDone: (r: CheckResult) => void }) {
  const [picks, setPicks] = useState<number[]>([]);
  const [shown, setShown] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const at = shown ? picks.length - 1 : picks.length;
  useEffect(() => { if (!shown) head.current?.focus(); }, [at, shown]);
  const q = questions[at];
  if (!q) return null;
  const next = () => {
    if (picks.length < questions.length) { setShown(false); return; }
    const names = [...new Set(questions.map((x) => x.field))];
    const ok = questions.map((x, i) => picks[i] === x.answer);
    onDone({ right: ok.filter(Boolean).length, total: questions.length, fields: names.map((name) => ({ name, total: questions.filter((x) => x.field === name).length, right: questions.filter((x, i) => x.field === name && ok[i]).length })) });
  };
  return (
    <div className="ln-check">
      <p className="ln-small">{at + 1} / {questions.length}問　{q.field}</p>
      <div className="ln-bar" aria-hidden="true"><i style={{ width: `${((at + 1) / questions.length) * 100}%` }} /></div>
      <h2 ref={head} tabIndex={-1}>{q.text}</h2>
      <div className="ln-choices">{q.choices.map((c, i) => <button key={c} type="button" disabled={shown} data-mark={shown ? (i === q.answer ? 'right' : i === picks[at] ? 'wrong' : undefined) : undefined} onClick={() => { setPicks([...picks, i]); setShown(true); }}>{c}</button>)}</div>
      <div role="status">{shown && <p className="ln-why"><b>{picks[at] === q.answer ? '正解です。' : '違いました。'}</b>{q.why}</p>}</div>
      {shown && <button type="button" className="ln-main" onClick={next}>{picks.length === questions.length ? '結果を見る' : '次の問題'}</button>}
    </div>
  );
}
