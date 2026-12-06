export interface ConversationTurn {
  role: 'user' | 'teacher';
  text: string;
}

export const MAX_CONVERSATION_TURNS = 6;

/** App-added footers on AI teacher answers (not written by the LLM). */
export const SOURCE_LABEL_PREFIX = '参考教材：';
export const GENERAL_EXPLANATION_LABEL = '※教材に該当する項目がないため、ヨガの一般的な説明としてお答えしました。';

export function buildSourceLabel(titles: string[]): string {
  return `${SOURCE_LABEL_PREFIX}${titles.map((t) => `ヨガ図鑑「${t}」`).join('、')}`;
}

/** Remove the app-added footer so it is not sent back to the LLM as teacher speech. */
export function stripAnswerFooter(text: string): string {
  return text
    .split('\n')
    .filter((line) => !line.startsWith(SOURCE_LABEL_PREFIX) && line !== GENERAL_EXPLANATION_LABEL)
    .join('\n')
    .trim();
}

export function buildConversationTurns(
  messages: Array<{ role: string; text: string }>,
  maxTurns: number = MAX_CONVERSATION_TURNS,
): ConversationTurn[] {
  const turns: ConversationTurn[] = [];
  for (const msg of messages) {
    const role = msg.role === 'user' ? 'user' : 'teacher';
    const raw = (msg.text ?? '').trim();
    const text = role === 'teacher' ? stripAnswerFooter(raw) : raw;
    if (text.length === 0) continue;
    turns.push({ role, text });
  }
  return turns.slice(-maxTurns);
}
