import type { StudentDiagnosisInput } from '../data';

/**
 * Answers in the free diagnosis that describe the person's own body or health.
 * They are stored only with the separate health consent (allow_sensitive_data_storage).
 * 「身体状態」 is health information as a whole; these 目的 name a condition, so they count too.
 */
export const HEALTH_GOALS: readonly string[] = ['肩こり改善', '腰痛改善', '睡眠改善'];

export function toStorableDiagnosisInput(input: StudentDiagnosisInput, allowHealth: boolean): { storable: StudentDiagnosisInput; containsHealthData: boolean } {
  const hasHealth = input.bodyConditions.length > 0 || input.goals.some((goal) => HEALTH_GOALS.includes(goal));
  if (allowHealth) return { storable: input, containsHealthData: hasHealth };
  return {
    storable: { ...input, bodyConditions: [], goals: input.goals.filter((goal) => !HEALTH_GOALS.includes(goal)) },
    containsHealthData: false,
  };
}
