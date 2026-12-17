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
  const segmented = [...segmenter.segment(normalizedQuery)]
    .filter((x: any) => x.isWordLike)
    .map((x: any) => x.segment);
  // 2026-12-17: 辞書に無い語は割られる（「クンバカ」→「クン」「バカ」、
  // 「数息観」→1文字ずつ）。続いたカタカナ・漢字のまとまりも語として見る。
  const runs = [
    ...(normalizedQuery.match(/[\p{Script=Katakana}ー]{3,}/gu) ?? []),
    ...(normalizedQuery.match(/[\p{Script=Han}]{2,}/gu) ?? []),
  ];
  return [...new Set([...segmented, ...runs])]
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

/**
 * 競技や場面への当てはめを書いた教材（サーフィン、ゴルフ、歌…）。
 * 題名でそれを聞かれたときは出してよいが、本文に出てくる語だけで
 * 引っぱってくると、どの質問にも顔を出す。
 *
 * 2026-12-17: 「クンバカ」「数息観」「Box Breathing」「バンダ」と聞くと、
 * これらの長い教材が上位を占めていた。長さも出現回数も近いので、
 * 回数や密度では分けられなかった（クンバカ: プラーナーヤーマ3.77 / 水泳3.34）。
 * 分けられるのは「その教材自身の主題か、当てはめ先か」だけ。
 */
const APPLIED_CATEGORIES = new Set(['wellness']);

export function isAppliedEntry(category: string | undefined): boolean {
  return APPLIED_CATEGORIES.has(category ?? '');
}

/** 語が、その語を主題にしうる教材を指しているか。漢字2文字以上かカタカナ3文字以上。 */
export function isSubjectLikeTerm(term: string): boolean {
  return /^[\p{Script=Han}]{2,}$/u.test(term) || /^[\p{Script=Katakana}ー]{3,}$/u.test(term);
}

/**
 * 本文の語の一致で点を付けてよいか。
 * 当てはめ教材は数に入れず、残った中で2件以下にしか出てこない語を「特徴語」とする。
 */
export function hasDistinctiveHit(
  hits: readonly string[],
  contentsOfSubjectEntries: readonly string[],
): boolean {
  return hits.some((t) => isSubjectLikeTerm(t)
    && contentsOfSubjectEntries.filter((c) => c.includes(t)).length <= 2);
}
