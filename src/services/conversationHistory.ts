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

// 直前にAI先生が問いかけ、その問いの中に出てきた言葉を短く返されたときは、
// 新しい話題ではなく「選択」として扱う（2026-12-17）。
// 例: 先生「呼吸や軽いヨガでリラックスする方法を試してみますか？」→ 利用者「ヨガ」。
// これを新しい話題として扱うと、教材から拾ったヨガの歴史が返ってしまう。
// 問いの中に無い言葉（「クンバカ」など）は、これまで通り話題として扱う。
export const CHOICE_PRACTICE_WORDS = ['ヨガ', 'アーサナ', '呼吸', '瞑想', 'ストレッチ'];

// 2026-12-17 追記：当初は「問いの中に出てきた言葉を返したとき」に限っていたが、
// 実際の人は選択肢の言葉をそのまま返さない。先生が「呼吸を整えますか？それとも休みますか？」
// と聞いたのに対し、利用者は「ヨガ」と答えた。これを拾えず、ヨガの歴史が返っていた。
// 直前が問いかけなら、短い返事はすべて「その問いへの答え」として扱う。
// ただし、返事そのものが説明を求めている場合（「ヨガとは」）は知識質問のまま。
const ASKS_FOR_EXPLANATION = /とは|について|教えて|何ですか|なんですか|意味|どういう/;

export function choiceFromPreviousQuestion(userMessage: string, turns: ConversationTurn[]): string | null {
  const lastTeacher = [...turns].reverse().find((t) => t.role === 'teacher');
  if (!lastTeacher || !/[？?]/.test(lastTeacher.text)) return null;
  const said = userMessage.trim();
  if (said.length === 0 || said.length > 12) return null;
  if (/[？?]/.test(said)) return null;
  if (ASKS_FOR_EXPLANATION.test(said)) return null;
  return said;
}
