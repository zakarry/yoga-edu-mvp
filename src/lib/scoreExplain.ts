import type { StudentDiagnosisInput } from '../data';

type Summary = Array<{ key: string; value: number }>;

/** 「伸ばすには」: one federation-style next step per score (asana → breath → meditation, no effect claims). */
export const SCORE_GROW_HINTS: Record<string, string> = {
  body: 'スークシュマ・ヴィヤーヤーマで足指・手指から目覚めさせ、立ち木のポーズで地面を押す感覚を育てます。',
  mind: '1分の数息観で心を一つに集め、そのあと浮かぶ想念を評価せずに流す時間をつくります。',
  breath: '完全呼吸で息を深くし、Box Breathing（4秒ずつ吸う・止める・吐く・止める）で息を保つ力を育てます。',
  understanding: '今日やった実践を、ヨガ図鑑・呼吸図鑑で一つ調べて意味を知ります。',
  practice: '1日2分のBox Breathingから。短くても毎日続けることを優先します。',
};

/**
 * Which of the person's answers moved each score, found by re-scoring with that one answer taken away.
 * This reuses the real scoring function, so the explanation can never drift from how the score is computed.
 */
export function explainScores(
  input: StudentDiagnosisInput,
  score: (input: StudentDiagnosisInput) => unknown,
  summarize: (scores: never) => Summary,
): Record<string, { up: string[]; down: string[] }> {
  const run = (i: StudentDiagnosisInput) => summarize(score(i) as never);
  const base = run(input);
  const factors: Array<{ label: string; without: StudentDiagnosisInput }> = [];
  if (input.yogaExperience !== '未経験') factors.push({ label: `ヨガ経験「${input.yogaExperience}」`, without: { ...input, yogaExperience: '未経験' } });
  // 運動習慣 is compared with the middle answer 「週1回程度」.
  if (input.exerciseHabit !== '週1回程度') factors.push({ label: `運動習慣「${input.exerciseHabit}」`, without: { ...input, exerciseHabit: '週1回程度' } });
  input.goals.forEach((g) => factors.push({ label: `目的「${g}」`, without: { ...input, goals: input.goals.filter((x) => x !== g) } }));
  input.preferredStyles.forEach((s) => factors.push({ label: `好きなスタイル「${s}」`, without: { ...input, preferredStyles: input.preferredStyles.filter((x) => x !== s) } }));
  input.participationModes.forEach((m) => factors.push({ label: `始め方「${m}」`, without: { ...input, participationModes: input.participationModes.filter((x) => x !== m) } }));
  input.bodyConditions.forEach((c) => factors.push({ label: `体の状態「${c}」`, without: { ...input, bodyConditions: input.bodyConditions.filter((x) => x !== c) } }));

  const out: Record<string, { up: string[]; down: string[] }> = {};
  base.forEach((b) => { out[b.key] = { up: [], down: [] }; });
  for (const f of factors) {
    const other = run(f.without);
    base.forEach((b) => {
      const o = other.find((x) => x.key === b.key);
      if (!o) return;
      const diff = b.value - o.value;
      if (diff >= 2) out[b.key].up.push(f.label);
      else if (diff <= -2) out[b.key].down.push(f.label);
    });
  }
  return out;
}
