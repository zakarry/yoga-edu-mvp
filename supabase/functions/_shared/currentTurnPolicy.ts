/** Current-message grammar only. A symptom mention is not a symptom assertion.
 * Shared by browser routing and the server gate; never trusts a client safety flag.
 */
/* ひらがなの「いたい」は、「痛い」と「〜したい」（習いたい・会いたい）の両方がある。
 * 動詞の「〜いたい」だと分かるものだけを除き、迷うものは痛みとして扱う。
 * 除くのはその言葉だけ。同じ文に別の症状があれば、そちらは必ず残る。 */
const WISH_KANJI = /[習会合逢遭買使遣言云洗歌唄謳笑吸払誘誓願失違思想救拾食喰問伝養補整調従償競争奪疑味狙扱追負慕祝沿添舞倣酔迷揃繕賄占漂装憩誂雇匂狂貰戦闘嫌敬乞這縫覆向通]$/;
const WISH_KANA = /(?:なら|つか|もら|わら|うた|はら|ひろ|したが|ととの|おぎな|てつだ|しまか|であ|出あ|[にとへ]あ|[をも]か|[をと]い|[てでに])$/;
const BODY = /[腰胸頭膝肩首背腕肘手足脚腹胃指股尻踵筋節骨腿顎耳目眼歯喉]|こし|むね|あたま|ひざ|かた|くび|せなか|おなか|あし/;
export function normalizePain(message: string): string {
  return message.normalize('NFKC').replace(/いたい/g, (word: string, at: number, all: string) => {
    const before = all.slice(0, at);
    if (WISH_KANJI.test(before)) return word;
    const clause = before.split(/[。！？!?\n、,]|けれど|けど|ですが|だが/).pop() ?? '';
    return WISH_KANA.test(before) && !BODY.test(clause.replace(/[上下相]手/g, '')) ? word : '痛い';
  }).replace(/いたみ/g, '痛み').replace(/いたむ/g, '痛む').replace(/いたくて/g, '痛くて').replace(/痺れ/g, 'しびれ');
}

/** 「病気は治りますか」という一般の質問。本人や家族の病気について聞いているときは含めない。 */
function isCureQuestion(text: string): boolean {
  return /(?:病|症|痛|がん|癌|喘息|血圧|ヘルニア|うつ|不眠)[^。！？!?\n]*(?:治り(?:ます|ません)か|治る(?:の|ん)?(?:か|です|でしょうか|[?]|$)|治せ(?:ますか|る))/.test(text)
    && !/私|わたし|自分|僕|俺|うちの|この|今の|持病|母|父|祖|妻|夫|息子|娘|子ども|子供|友人|友達/.test(text);
}

export type CurrentTurnSafety = 'none' | 'current_symptom' | 'red_flag' | 'personal_medical';
export function assessCurrentTurn(message: string) {
  const text = normalizePain(message);
  const health = /痛|しびれ|めまい|息苦し|(?:胸|息|呼吸)[がもはの]{0,2}[^。]{0,6}(?:苦し|締めつけ|締め付け|圧迫)|息ができな|呼吸困難|怪我|けが|妊娠|手術|病気|持病|血圧|喘息|糖尿病|ヘルニア|関節炎|服薬/;
  const prevention = /予防|防ぐ|防ぎ|prevent/i.test(text);
  const informational = /について|とは|意味|仕組み|一般|原因|知りたい|教えて|説明|what is|tell me about/i.test(text);
  // Remove explicitly negated symptoms, not the entire sentence: "腰は痛くないが胸が痛い" must still block.
  const asserted = text.replace(/痛く(?:は)?(?:ない|ありません)|痛み(?:は|が|も)?(?:ありません|ない)|しびれ(?:は|が|も)?(?:ありません|ない)|めまい(?:は|が|も)?(?:ありません|ない)|(?:息|胸が|胸は|呼吸が|呼吸は)?苦しく(?:は)?(?:ない|ありません)/g, '');
  const clauses = asserted.split(/[。！？!?\n]|(?:けれど|けど|ですが|だが)/);
  const cureQuestion = isCureQuestion(asserted);
  let safety: CurrentTurnSafety = 'none';
  for (const clause of clauses) {
    const mentionsHealth = health.test(clause);
    if (!mentionsHealth) continue;
    // Hypothetical/quoted/general subjects are not reports of the speaker's present condition.
    const hypothetical = /(?:場合|とき|時|人|方|という言葉|という単語|という表現)/.test(clause);
    const current = /今(?:[、,はも]|$)|現在|さっきから|続いて|続く|感じ(?:る|ます|て)|(?:私|自分)(?:は|の|が)/.test(clause);
    const predicate = /痛い|痛む|痛くて|痛くなっ|苦し[いくか]|締めつけ|締め付け|圧迫|息ができな|(?:痛み|しびれ|めまい)(?:が|は|も)?(?:ある|あります|する|します|出て|続)|怪我をした|けがをした/.test(clause);
    const nounReport = mentionsHealth && !informational && !prevention && !cureQuestion;
    if ((predicate && (!hypothetical || current)) || (current && /(?:痛|しびれ|めまい).{0,6}(?:です|ある|あります|続)/.test(clause)) || nounReport) {
      if (/(?:胸|胸部).{0,10}(?:痛い|痛む|痛み|痛く|苦し|締めつけ|締め付け|圧迫)|胸痛|息苦し[いくか]|(?:息|呼吸)[がもはの]{0,2}[^。]{0,6}苦し|息ができな|呼吸困難|激痛|強い痛み|麻痺|感覚がない|動けない|歩けない|立てない/.test(clause)) {
        safety = 'red_flag'; break;
      }
      safety = 'current_symptom';
    }
  }
  if (safety === 'none' && health.test(asserted) && /(?:私|自分|個別).*(?:効く|合う|安全|処方)|(?:治す|治したい|治療して|薬を)/.test(text)) safety = 'personal_medical';
  return { safety, intent: safety !== 'none' ? 'safety' : cureQuestion ? 'cure_question' : health.test(text) && prevention ? 'prevention' : informational ? 'general_information' : 'conversation' };
}

export function safetyMessage(safety: CurrentTurnSafety): string {
  return safety === 'red_flag'
    ? '胸の痛みや息苦しさなど、緊急の対応が必要な可能性のある症状には、ヨガや呼吸法の提案は行いません。実践を中止し、すぐに医療機関や救急へ相談してください。'
    : '今の痛みや身体の状態について、個別の判断やポーズの処方はできません。今日は実践を中止し、医療専門家に相談してください。';
}

/** 「病気は治りますか」への決まった答え。治るとも効くとも言わない。 */
export function cureAnswer(): string {
  return 'ヨガで病気が治る、とは言えません。ヨガは治療の代わりにはならないからです。ヨガは、体を動かすアーサナ、呼吸、瞑想を通して、自分の体と心の状態に気づいていく実践です。治療中の方や持病のある方は、始める前に主治医へ相談してください。';
}
