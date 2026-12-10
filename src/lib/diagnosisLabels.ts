import { STYLES } from '../DiagnosisV2Page';

/** Saved diagnoses keep an internal id (e.g. 'pranaSit') from the detailed diagnosis; show its Japanese name. */
export function diagnosisResultLabel(resultType: string | null | undefined): string {
  if (!resultType) return '診断';
  const style = (STYLES as Record<string, { name: string } | undefined>)[resultType];
  return style?.name ?? resultType;
}
