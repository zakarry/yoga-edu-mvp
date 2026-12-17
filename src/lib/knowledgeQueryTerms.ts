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
