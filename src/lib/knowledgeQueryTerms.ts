/**
 * 教材を引くときに数えない言葉。
 * 2026-12-17: 「瞑想だけ5分」で、瞑想の質問にスポーツヨガの教材
 * （サーフィン・ゴルフ・サッカー）が出ていた。「だけ」が中身の一致として
 * 数えられ、瞑想と合わせて2語一致になり、どの長文教材でも点が付いていた。
 * 話題を持たない言葉は数えない。
 */
export const STOP_TERMS = /^(です|ます|たい|ください|について|教え|ポーズ|ヨガ|アーサナ|よい|お願い|please|pose|poses|だけ|こと|もの|とき|ため|よう|など|ほか|ほう|まま|あと|いま|ここ|そこ|これ|それ|あれ|どれ|どこ|どんな|いつ|なに|くらい|ぐらい|すこし|ちょっと|とても|もっと|また|でも|から|まで|ので|けど|した|して|する|しま|でき|ある|あり|ありま|いる|なる|なり|すか|思い|感じ|自分|場合|くだ|さい|ませ|ましょ)$/;

/**
 * 教材の中身と突き合わせる言葉を、正規化済みの質問から取り出す。
 * 1文字の語と、上の止め言葉は数えない。
 */
export function extractQueryTerms(normalizedQuery: string): string[] {
  const segmenter = new (Intl as any).Segmenter('ja', { granularity: 'word' });
  return [...segmenter.segment(normalizedQuery)]
    .filter((x: any) => x.isWordLike)
    .map((x: any) => x.segment)
    .filter((x: string) => x.length >= 2 && !STOP_TERMS.test(x));
}

/**
 * 教材を採用する点数の下限を決める。
 * 90点以上（題名・別名の一致）が一つでもあれば、そこだけを採る。
 * 無ければ下げるが、60点までにとどめる。
 *
 * 2026-12-17: ここは40点だった。scoreCandidate は「質問の文字列が本文の
 * どこかに含まれる」だけで40点を返すため、「瞑想」の一語でも、本文に
 * その語を含む長文教材が3件そのまま採られていた。60点にすると、
 * 題名・別名の一致（70点以上）、前のやりとりの題名（60点）、
 * 複数語の中身一致（66点以上）だけが残る。
 */
export const KNOWLEDGE_STRONG_SCORE = 90;
export const KNOWLEDGE_MIN_SCORE = 60;

export function pickKnowledgeThreshold(scores: readonly number[]): number {
  return scores.some((s) => s >= KNOWLEDGE_STRONG_SCORE) ? KNOWLEDGE_STRONG_SCORE : KNOWLEDGE_MIN_SCORE;
}
