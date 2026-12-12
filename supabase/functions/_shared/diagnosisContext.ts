// AI先生 uses the latest diagnosis only when the member turned on 「AI先生への利用」 (privacy_settings.allow_ai_memory).
// The server reads both from the database with the member's own token; nothing sent by the page is trusted.
// Only the type name and the 伸ばしどころ go to the model. Answers and health notes never do.

export type DiagnosisScores = Record<string, unknown>;

export interface DiagnosisRow {
  result_type: string | null;
  safety_state: string | null;
  score_json: DiagnosisScores | null;
  created_at: string | null;
}

const AREAS: Array<{ label: string; keys: string[] }> = [
  { label: '身体', keys: ['flexibility', 'strengthStability', 'postureBalance'] },
  { label: '心', keys: ['stressManagement', 'lifestyle'] },
  { label: '呼吸', keys: ['breathFocus'] },
  { label: '理解', keys: ['yogaUnderstanding'] },
  { label: '実践', keys: ['yogaActivity'] },
];

function areaValue(scores: DiagnosisScores, keys: string[]): number | null {
  const values = keys.map((k) => scores[k]).filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (values.length === 0) return null;
  return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
}

/** The area with the lowest score (same rule as the home screen's 「伸ばしどころ」). */
export function focusArea(scores: DiagnosisScores | null): string | null {
  if (!scores || typeof scores !== 'object') return null;
  let best: { label: string; value: number } | null = null;
  for (const area of AREAS) {
    const value = areaValue(scores, area.keys);
    if (value === null) continue;
    if (!best || value < best.value) best = { label: area.label, value };
  }
  return best?.label ?? null;
}

function clean(text: string | null, max: number): string {
  return (text ?? '').replace(/[\r\n【】]/g, ' ').trim().slice(0, max);
}

/** Section added to the system content, or '' when there is no consent or no diagnosis. */
export function buildDiagnosisSection(allowAiMemory: boolean, diagnosis: DiagnosisRow | null): string {
  if (!allowAiMemory || !diagnosis) return '';
  if (diagnosis.safety_state && diagnosis.safety_state !== 'normal') {
    return '\n\n【AI診断（本人が利用に同意）】\n直近の診断で安全上の確認が必要と出ています。個別の練習の提案はせず、体の状態については医師や専門家への相談を勧めてください。診断の中身には触れないでください。';
  }
  const type = clean(diagnosis.result_type, 40);
  const focus = focusArea(diagnosis.score_json);
  if (!type && !focus) return '';
  const lines = ['\n\n【AI診断（本人が利用に同意）】'];
  if (type) lines.push(`タイプ: ${type}`);
  if (focus) lines.push(`伸ばしどころ: ${focus}`);
  lines.push('「今日は何をしたらよい？」「何から始めたらいい？」のように今日の練習を相談されたら、最初に「診断で伸ばしどころが○○だったので」と理由を一言添えて、アプリの「今日の実践」（微細な運動→アーサナ→完全呼吸→クンバカ→数息観の瞑想、約11分。ホームの「今日の実践を始める」から）を勧めてください。');
  lines.push('それ以外の話では、会話に関係があるときだけ理由として短く触れてください。診断を根拠に効果や改善を約束しないでください。本人の今の言葉（気分・体調・時間）を診断より優先してください。');
  return lines.join('\n');
}
