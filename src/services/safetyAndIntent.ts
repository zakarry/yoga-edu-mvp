import { assessCurrentTurn, normalizePain } from '../../supabase/functions/_shared/currentTurnPolicy';

export const SAFETY_KEYWORDS = [
  '痛い', '痛み', '疼痛', '怪我', '妊娠', '既往症', '病気', '腰痛', '膝が', '肩が痛',
  '高血圧', '低血圧', '診断', '治療', '薬', 'めまい', 'しびれ', '手術',
  '効く', 'に効く', '合うポーズ', '合う呼吸',
  '喘息', '偏頭痛', 'ヘルニア', '関節炎', '糖尿病',
  '安全', '腰に安全', '膝に安全',
  '息苦しい', '動けない', '歩けない', '立てない',
  'しびれが', 'めまいが', '腫れ', '熱がある',
  '麻痺', '感覚がない', '動かない',
];

const SAFETY_SENSITIVE_KEYWORDS = [
  '痛い', '強い痛み', '痛み', 'しびれ', 'めまい', '息苦しい',
  '医師', '運動制限', '制限', '手術', '怪我', '怪我を',
  '妊娠', '既往症', '病気', '診断', '治療', '薬',
  '高血圧', '低血圧', 'ヘルニア', '関節炎', '糖尿病', '喘息',
  '動けない', '歩けない', '立てない', '腫れ',
  '麻痺', '感覚がない', '動かない',
];

const HIRAGANA_TO_KANJI: Array<[RegExp, string]> = [
  [/しびれ/g, 'しびれ'],
  [/痺れ/g, 'しびれ'],
  [/めまい/g, 'めまい'],
  [/息苦しい/g, '息苦しい'],
  [/きず/g, '怪我'],
  [/けが/g, '怪我'],
  [/はれ/g, '腫れ'],
  [/まひ/g, '麻痺'],
];

function normalizeForSafety(text: string): string {
  // 「習いたい」を「痛い」と読まないよう、いたいの読み分けはサーバーと同じ決まりを使う。
  let result = normalizePain(text);
  for (const [pattern, replacement] of HIRAGANA_TO_KANJI) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

const KATAKANA_HIRAGANA: Record<string, string> = {
  'ア':'あ','イ':'い','ウ':'う','エ':'え','オ':'お',
  'カ':'か','キ':'き','ク':'く','ケ':'け','コ':'こ',
  'サ':'さ','シ':'し','ス':'す','セ':'せ','ソ':'そ',
  'タ':'た','チ':'ち','ツ':'つ','テ':'て','ト':'と',
  'ナ':'な','ニ':'に','ヌ':'ぬ','ネ':'ね','ノ':'の',
  'ハ':'は','ヒ':'ひ','フ':'ふ','ヘ':'へ','ホ':'ほ',
  'マ':'ま','ミ':'み','ム':'む','メ':'め','モ':'も',
  'ヤ':'や','ユ':'ゆ','ヨ':'よ','ワ':'わ','ヲ':'を','ン':'ん',
  // 2026-12-17: ラ行がまるごと抜けていた。「ストレス」が「すとレす」、
  // 「プラーナーヤーマ」が「ぷラなやま」になり、正規化が用途を果たしていなかった。
  'ラ':'ら','リ':'り','ル':'る','レ':'れ','ロ':'ろ','ヮ':'ゎ',
  'ガ':'が','ギ':'ぎ','グ':'ぐ','ゲ':'げ','ゴ':'ご',
  'ザ':'ざ','ジ':'じ','ズ':'ず','ゼ':'ぜ','ゾ':'ぞ',
  'ダ':'だ','ヂ':'ぢ','ヅ':'づ','デ':'で','ド':'ど',
  'バ':'ば','ビ':'び','ブ':'ぶ','ベ':'べ','ボ':'ぼ',
  'パ':'ぱ','ピ':'ぴ','プ':'ぷ','ペ':'ぺ','ポ':'ぽ',
  'ャ':'ゃ','ュ':'ゅ','ョ':'ょ','ッ':'っ','ー':'',
  'ァ':'ぁ','ィ':'ぃ','ゥ':'ぅ','ェ':'ぇ','ォ':'ぉ',
  'ヴ':'う','ヶ':'け','ヵ':'か',
};

export function normalizeInput(text: string): string {
  let result = text.trim();
  result = result.replace(/[Ａ-Ｚａ-ｚ０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0));
  result = result.replace(/　/g, ' ');
  result = result.replace(/\s+/g, ' ');
  result = result.replace(/[ーー−‐–]/g, '');
  result = result.replace(/[！？｡｢｣､ｎ]/g, (ch) => ({'！':'!','？':'?','｡':'。','｢':'「','｣':'」','､':'、','ｎ':'n'} as Record<string,string>)[ch] ?? ch);
  let katakanaToHira = '';
  for (const ch of result) {
    katakanaToHira += KATAKANA_HIRAGANA[ch] ?? ch;
  }
  result = katakanaToHira;
  for (const [pattern, replacement] of HIRAGANA_TO_KANJI) {
    result = result.replace(pattern, replacement);
  }
  return result.trim();
}

const USER_STATE_PATTERNS = [
  'からだが固い', '体が固い', 'からだが硬い', '体が硬い',
  '固いです', '硬いです', '固い気がする', '硬い気がする',
  '固い感じ', '硬い感じ', '固い気が', '硬い気が',
  '柔軟性がない', '柔軟性が気になる', '柔軟性が足りない',
  '股関節が固い', '股関節が硬い', '肩が固い', '肩が硬い',
  '脚が固い', '脚が硬い', '腰が固い', '腰が硬い',
  '首が固い', '首が硬い', '背中が固い', '背中が硬い',
  '運動不足', '久しぶり', '体を動かしてない',
  '体を動かしていない', '運動してない', '運動していない',
  '体を動かしていない', '最近動かしてない', '最近動かしていない',
  '疲れやすい', '疲れが溜ま', '疲れがたま', '疲れている', '疲れた', 'つかれた', '今日は疲れ', '今日つかれ',
  '肩こりがひどい', '腰が重い', 'だるい',
  'ストレスが溜ま', 'ストレスがたま',
  'あまり体を動かして', '体を動かしてない',
];

// 一語で状態だけを言われたときに拾う（「ストレス」「不安」「肩こり」など）。
// USER_STATE_PATTERNS は「ストレスが溜ま」のように語尾まで揃わないと当たらず、
// 一語の訴えが知識質問として扱われ、辞書的な説明と「教材に該当する項目がない」が
// 返っていた（2026-12-17 実機で判明）。
// 「ストレスとは」のように説明を求めている場合は知識質問のまま扱う。
const BARE_STATE_PATTERNS = [
  'ストレス', '不安', 'イライラ', 'いらいら', '緊張',
  '眠れない', '寝れない', '寝付けない', '寝つけない',
  '落ち込', '憂鬱', 'ゆううつ', '気分が重', '元気が出な',
  '肩こり', '首こり', 'だるさ',
];

const CASUAL_PATTERNS = [
  'こんにちは', 'こんばんは', 'おはよう', 'おはようございます',
  'ありがとう', 'ありがとうございます', 'よろしく', 'よろしくお願いします',
  'はじめまして', 'こんちわ', 'やあ',
  'ヨガって気持ちいい', 'ヨガきもちいい', '気持ちいい',
  'ヨガ楽しい', 'たのしい', '楽しい',
  '久しぶり', 'ひさしぶり',
];

const PREFERENCE_PATTERNS = [
  '詳しく教えて', '詳しく説明', 'もっと詳しく',
  '短くして', '短めで', '簡潔に',
  '褒めて', 'ほめて', 'もっと褒めて',
  '褒めすぎ', 'ほめすぎ',
  'もっと励まして', '励ましは控えて',
  'クイズを増やして', 'クイズを減らして',
  '声のトーン', 'ゆっくり話して', '早く話して',
  'ゆっくりしたヨガが好き', 'ゆっくりしたヨガ', '呼吸法が好き',
  '朝にやりたい', '夜にやりたい', '説明は短い方がいい',
  '好きな実践', '説明スタイル',
];

export type ResponseSource =
  | 'safety_gate'
  | 'conversation_template'
  | 'today_planner'
  | 'knowledge'
  | 'llm'
  | 'error';

export interface ConversationRouterDebug {
  rawInput: string;
  normalizedInput: string;
  safetyResult: string | null;
  intent: ConversationIntent;
  responseSource: ResponseSource;
}

export type ConversationIntent =
  | 'knowledge_question'
  | 'user_state'
  | 'preference'
  | 'practice_request'
  | 'casual_conversation'
  | 'safety_sensitive'
  | 'safety_prescription_request'
  | 'safety_general_information'
  | 'safety_red_flag'
  | 'conversational_clarification'
  | 'contextual_followup'
  | 'unknown';

const CONVERSATION_REPAIR_PATTERNS = [
  '話が噛み合わない', '噛み合わない',
  '違う', 'そうじゃない', 'それじゃない',
  '質問と違う', '聞いてることと違う',
  'もういい', '全然違う',
  '違います', 'ちがう',
  '話がずれて', 'ずれている',
  'そうじゃなくて',
  '見当違い',
];

export function isConversationRepair(text: string): boolean {
  const normalized = normalizeForSafety(text.trim());
  return CONVERSATION_REPAIR_PATTERNS.some((pat) => normalized.includes(pat));
}

const GREETINGS = ['こんにちは', 'こんばんは', 'おはよう', 'ありがとう', 'よろしく'];

const CLARIFICATION_PATTERNS = [
  'どういうこと', 'どういう意味', 'どういう意味ですか',
  'どういうことですか', 'どういうこと？',
  'なぜ', 'なぜですか', 'なんで',
  'それって何', 'それってなに',
  'さっきの意味', 'さっきの意味は',
  '意味がわからない',
  '話さないって', '話さないってどういう',
  '言わないって', '言わないってどういう',
  'しないって', 'しないってどういう',
  'できないって', 'できないってどういう',
];

const CONTEXTUAL_FOLLOWUP_PATTERNS = [
  '一般的な話して', '一般的な話', '一般論として',
  'それ教えて', 'それについて', 'それって安全',
  '詳しく', 'もっと詳しく',
  '続けて', 'さっきの話', 'さっきの',
  'それについて教えて', 'それについて話して',
  '一般的な説明して', '一般論話して',
  'もっと話して', 'もう少し聞かせて',
  '深掘り', 'もう少し詳しく',
  'それで？', 'それから', 'で？',
];

export function isContextualFollowup(text: string): boolean {
  return CONTEXTUAL_FOLLOWUP_PATTERNS.some((pat) => text.includes(pat));
}

const PRESCRIPTION_REQUEST_PATTERNS = [
  '効くポーズ', '効く呼吸', '効くアーサナ',
  '効くポーズある', '効く呼吸ある',
  '治る', '治します', '改善',
  'おすすめのポーズ', 'おすすめの呼吸',
  '合うポーズ', '合う呼吸',
  '安全なポーズ', '安全な呼吸',
  'これなら安全', 'これなら大丈夫',
  '腰痛に効く', '腰痛向け',
  '痛みに効く', '痛みに合う',
  '私の', '今の私', '私に', '私には',
  'このポーズは私', 'このポーズは今',
];

const RED_FLAG_PATTERNS = [
  '激しく痛い', '激痛', '強い痛み', 'すごく痛い',
  '動けない', '歩けない', '立てない',
  'しびれが', 'めまいが', '息苦しい',
  '手術', '骨折', '脱臼',
  '血', '腫れ', '熱がある',
  '麻痺', '感覚がない', '動かない',
];

const GENERAL_INFO_PATTERNS = [
  'について教えて', 'について説明', '一般的に教えて',
  '一般的に説明', '一般論として教えて',
  '向いているヨガ', '向いているポーズ',
  '人はどんな', 'ひとはどんな',
  '腰痛いひと', '腰痛い人', '腰痛の人',
  '腰が気になる人', '肩こりの人',
  '膝が気になる人',
  'について知りたい', 'について知りたい',
];

export function isRedFlag(text: string): boolean {
  return RED_FLAG_PATTERNS.some((pat) => text.includes(pat)) || assessCurrentTurn(text).safety === 'red_flag';
}

const PLAIN_TOPIC_PATTERNS = ['について教えて', 'について説明', 'について知りたい'];

function isPlainTopicQuestion(text: string): boolean {
  const matched = GENERAL_INFO_PATTERNS.filter((pat) => text.includes(pat));
  if (/痛|腰|肩|膝|首|背中|股関節|しびれ|病|症|不調|妊娠/.test(text)) return false;
  return matched.length > 0 && matched.every((pat) => PLAIN_TOPIC_PATTERNS.includes(pat));
}

export function isGeneralInfoRequest(text: string): boolean {
  return GENERAL_INFO_PATTERNS.some((pat) => text.includes(pat));
}

export function isClarificationIntent(text: string): boolean {
  return CLARIFICATION_PATTERNS.some((pat) => text.includes(pat));
}

export function isPrescriptionRequest(text: string): boolean {
  return PRESCRIPTION_REQUEST_PATTERNS.some((pat) => text.includes(pat));
}

export function classifyIntent(text: string): ConversationIntent {
  const normalized = normalizeForSafety(text.trim());

  if (isContextualFollowup(normalized)) return 'contextual_followup';

  if (isClarificationIntent(normalized)) return 'conversational_clarification';

  for (const kw of SAFETY_SENSITIVE_KEYWORDS) {
    if (normalized.includes(kw)) {
      if (isRedFlag(normalized)) return 'safety_red_flag';
      if (isPrescriptionRequest(normalized)) return 'safety_prescription_request';
      if (isGeneralInfoRequest(normalized)) return 'safety_general_information';
      return 'safety_sensitive';
    }
  }

  if (isRedFlag(normalized)) return 'safety_red_flag';
  if (isPrescriptionRequest(normalized)) return 'safety_prescription_request';
  // Without a safety keyword, 「〇〇について教えて」 is a plain topic question
  // (e.g. ゴルフ, 太陽礼拝), not a request about pain or a body concern.
  if (isGeneralInfoRequest(normalized) && !isPlainTopicQuestion(normalized)) return 'safety_general_information';

  for (const pat of PREFERENCE_PATTERNS) {
    if (normalized.includes(pat)) return 'preference';
  }

  for (const pat of USER_STATE_PATTERNS) {
    if (normalized.includes(pat)) return 'user_state';
  }

  if (!isExplanationIntent(normalized)) {
    for (const pat of BARE_STATE_PATTERNS) {
      if (normalized.includes(pat)) return 'user_state';
    }
  }

  if (isExplanationIntent(normalized)) return 'knowledge_question';

  if (isPracticeRequest(normalized)) return 'practice_request';

  if (GREETINGS.some((g) => normalized === g || normalized.startsWith(g))) {
    return 'casual_conversation';
  }

  if (normalized.length <= 30 && !normalized.includes('。')) {
    // 2026-12-19: 「終わりました」「肩が少し楽になりました」のような報告が、
    // 「ます」に当たらず検索語とみなされ、教材の注釈が付いていた。
    // 「まし」「ませ」も文の形として数える。
    const looksLikeKeyword = !normalized.includes('です') && !normalized.includes('ます')
      && !normalized.includes('まし') && !normalized.includes('ませ')
      && !normalized.includes('たい') && !normalized.includes('のですが');
    if (looksLikeKeyword && !isPracticeRequest(normalized)) {
      return 'knowledge_question';
    }
  }

  if (normalized.length <= 15) return 'casual_conversation';

  return 'casual_conversation';
}

export const PRACTICE_REQUEST_KEYWORDS = [
  '合う', 'おすすめ', 'やれば', 'やったほうが', 'すべき',
  '今日何を', '今日やる', 'プラン', 'メニュー',
];

export const EXPLANATION_PATTERNS = [
  'とは', 'とは何', 'って何', 'とはどういう', 'どういう意味',
  '教えて', '説明して', 'について', 'とは？',
  'どういう', 'どんなもの', 'どんな意味',
];

export function detectSafetyKeyword(text: string): string | null {
  const normalized = normalizeForSafety(text);
  for (const kw of SAFETY_KEYWORDS) {
    if (normalized.includes(kw)) return kw;
  }
  // 「胸が苦しい」のように語の一覧に無い症状も、サーバーと同じ判定で拾う。
  return assessCurrentTurn(text).safety === 'none' ? null : '症状';
}

export function isExplanationIntent(text: string): boolean {
  if (PRACTICE_REQUEST_KEYWORDS.some((kw) => text.includes(kw))) return false;
  return EXPLANATION_PATTERNS.some((pat) => text.includes(pat));
}

const PRACTICE_INTENT_KEYWORDS = [
  '合う', 'おすすめ', 'やれば', 'やったほうが', 'すべき',
  '今日何を', '今日やる', 'プラン', 'メニュー',
  'メニュー', '中心に', '中心で', '多め', '増やして', '減らして',
  '入れて', '入れたい', '組み合わせ',
  '短く', '短め', '長め', '時間がない',
];

// 「瞑想してみたい」は「したい」を含まない（し・て・み・た・い）。
// そのため利用者が自然に打つ言い方を取りこぼしていた（2026-12-16 に実機で判明）。
// やりたい形を表す語尾をまとめて見る。
const PRACTICE_WISH_MARKERS = ['中心', '多め', '増や', 'したい', 'してみたい', 'やりたい', 'やってみたい'];
function wantsToPractice(text: string): boolean {
  return PRACTICE_WISH_MARKERS.some((marker) => text.includes(marker));
}

// 2026-12-20: 「ヨガを初めてする人は、何から始めればいいですか？」が雑談と判定され、
// 「何か知りたいことがありますか？」と聞き返して終わっていた。すでに何から始めるかを
// 聞かれているのに、受け止めずに返している状態だった。最初に打つ言い方を実践の相談として扱う。
const BEGINNER_START_PATTERNS = [
  '何から', '何を始め', '何をすれば', '何をしたら',
  'どこから始め', 'どこからはじめ',
  '始めればいい', 'はじめればいい', '始めたらいい', 'はじめたらいい',
  '最初に何', '最初は何',
];

/** 初めての人の「何から始めれば」。返事で最初の一つを名指しするために使う。 */
export function isBeginnerStartQuestion(text: string): boolean {
  return BEGINNER_START_PATTERNS.some((pat) => text.includes(pat));
}

export function isPracticeRequest(text: string): boolean {
  if (/\d+\s*分/.test(text)) return true;
  if (isBeginnerStartQuestion(text)) return true;
  if (text.includes('今日何') || text.includes('今日やる') || text.includes('今日は何')) return true;
  if (text.includes('寝る前') || text.includes('寝るまえ')) return true;
  if (text.includes('呼吸') && wantsToPractice(text)) return true;
  // normalizeInput は長音を消してひらがなに直すため「アーサナ」は「あさな」で届く。
  if ((text.includes('アーサナ') || text.includes('あさな')) && wantsToPractice(text)) return true;
  if (text.includes('瞑想') && wantsToPractice(text)) return true;
  if (text.includes('リラックス') || text.includes('やさしい') || text.includes('フロウ') || text.includes('動かしたい') || text.includes('動かす')) return true;
  if (text.includes('落ち着')) return true;
  return PRACTICE_INTENT_KEYWORDS.some((kw) => text.includes(kw));
}

export function isLikelyKnowledgeQuery(text: string): boolean {
  if (isExplanationIntent(text)) return true;
  const normalized = text.trim();
  if (normalized.length > 30) return false;
  return !['こんにちは', 'こんばんは', 'おはよう', 'ありがとう', 'よろしく'].includes(normalized);
}

export function extractExplanationKeyword(text: string): string {
  return text
    .replace(/とはどういう意味ですか?|とは何ですか?|とは？|とは\?|って何ですか?|って何？|って何\?|について教えてください?|について説明してください?|を説明してください?|説明してください?|教えてください?/g, '')
    .replace(/[「」？?。、，,]/g, '')
    .replace(/^(この|その)\s*/, '')
    .replace(/簡単に|詳しく|わかりやすく/g, '')
    .trim();
}

export type QuestionType =
  | 'how_to'
  | 'teaching_points'
  | 'precautions'
  | 'breathing'
  | 'breathing_pattern'
  | 'purpose'
  | 'benefits_general'
  | 'beginner_adaptation'
  | 'body_awareness'
  | 'definition'
  | 'comparison'
  | 'duration'
  | 'focus_point'
  | 'distraction_handling'
  | 'general';

const QUESTION_TYPE_PATTERNS: Array<[QuestionType, RegExp]> = [
  ['how_to', /やり方|方法|手順|どうやる|やりかた|どうする|入れ方|入り方|入りかた/],
  ['teaching_points', /教える時|教えるとき|指導.*注意|教える.*気を付|教える.*気をつけ|指導上|教えるとき/],
  ['precautions', /注意点|気を付ける|気をつける|注意.*は|気を付け|気をつけ|禁忌|避けるべき|気をつけたほうが/],
  ['breathing_pattern', /呼吸の順番|順序|パターン|吸う.*止める.*吐く|息を止める/],
  ['breathing', /呼吸.*は|呼吸.*どう|呼吸法|呼吸.*教え|息.*吐く|息.*吸う|呼吸.*について|^呼吸は？?$|^呼吸$/],
  ['distraction_handling', /雑念|気が散る|散漫|集中.*切れる|気がそれる|考えが浮かぶ/],
  ['focus_point', /どこに意識|何に集中|焦点|意識.*向ける|集中する.*は|注目する/],
  ['purpose', /目的|なぜ.*やる|何のため|ねらい|意味.*は/],
  ['benefits_general', /効果|メリット|良いこと|利点|得られる|意味がある|役に立つ/],
  ['beginner_adaptation', /初心者|ビギナー|はじめて|初めて|初心者向け|初心者には/],
  ['body_awareness', /どこを意識|意識する|感じる|意識.*ポイント|気をつける.*部分|効く.*部分/],
  ['definition', /とは|って何|とは何|どんな.*ポーズ|どんな.*呼吸|どんな.*瞑想|とは？|とは\?/],
  ['comparison', /違い|比べ|比較|どっち|どちら|との違い/],
  ['duration', /何分|どれくらい|時間|何秒|どのくらい/],
];

export function classifyQuestionType(text: string): QuestionType {
  const normalized = normalizeForSafety(text);
  for (const [type, pattern] of QUESTION_TYPE_PATTERNS) {
    if (pattern.test(normalized)) return type;
  }
  return 'general';
}

const POSE_NAME_PATTERNS: Array<[string, RegExp]> = [
  ['tadasana', /山のポーズ|ターダーサナ|tadasana|山のポース/i],
  ['vrksasana', /立ち木|ヴルクシャーサナ|vrksasana|木のポーズ|立ち木のポーズ/i],
  // 「座って前屈」は、より広い /前屈/ より先に判定する。順番が逆だと
  //（パシュチモッターナーサナのつもりが）立位のウッターナーサナが返っていた。
  ['paschimottanasana', /座って前屈|パスチモッターナーサナ|paschimottanasana|座.*前屈/i],
  ['uttanasana', /前屈|ウッターナーサナ|uttanasana|やさしい前屈/i],
  // 「休息のポーズ」はカタログ上 savasana の名前。ここに重複して書かれていたため、
  // 先に並ぶ balasana が勝ってチャイルドポーズが返っていた。
  ['balasana', /チャイルドポーズ|バーラーサナ|balasana|チャイルド|チャイルドのポーズ/i],
  ['catcow', /猫と牛|キャットカウ|猫牛|cat.?cow|マジャリア|ビティラ/i],
  ['savasana', /休息のポーズ|サバーサナ|savasana|死体のポーズ|シャバーサナ/i],
  ['setu-bandhasana', /橋のポーズ|セツバンダーサナ|setu.?bandha/i],
  ['bhujangasana', /コブラ|ブジャンガーサナ|bhujangasana/i],
  ['trikonasana', /三角のポーズ|トリコーナーサナ|trikonasana/i],
  ['vajrasana', /金剛座|正座|ヴァジュラーサナ|vajrasana/i],
  // 2026-12-17: 見出しが1行も無く、名前で呼んでも始められなかったポーズ。
  // 「ねじった椅子」は、より広い「椅子のポーズ」より先に判定する。
  ['parivrtta-utkatasana', /ねじった椅子|パリヴリッタウトカターサナ|parivrtta.?utkatasana/i],
  ['utkatasana', /椅子のポーズ|いすのポーズ|ウトカターサナ|utkatasana/i],
  ['virabhadrasana-2', /戦士のポーズ\s*(?:2|II|二)|ヴィーラバドラーサナ|virabhadrasana/i],
  ['malasana', /花輪のポーズ|マラーサナ|malasana|しゃがむポーズ/i],
  ['ardha-matsyendrasana', /半分の魚の王|アルダマツヤエンドラーサナ|ardha.?matsyendra|座ったねじり/i],
  ['jathara-parivartanasana', /仰向けのねじり|寝たままねじり|ジャタラパリヴァルタナーサナ|jathara/i],
];

export function extractPoseId(text: string): string | null {
  const normalized = normalizeInput(text);
  // normalizeInput はカタカナをひらがなに直して長音を消すため（「山のポーズ」→「山のぽず」）、
  // カタカナで書かれた見出しは正規化後の文字列には一度も当たらなかった。素のままの入力でも照合する。
  const raw = text.trim();
  for (const [id, pattern] of POSE_NAME_PATTERNS) {
    if (pattern.test(raw) || pattern.test(normalized)) return id;
  }
  return null;
}

const BREATHWORK_ALIASES: Record<string, string[]> = {
  'box-breathing': ['box breathing', 'boxbreathing', 'ボックスブリージング', 'ボックス呼吸', '箱の呼吸', 'ほっくすふりーひんく', 'ほっくす'],
  'abdominal-breathing': ['腹式呼吸', 'アブドミナル', '腹部呼吸', 'お腹の呼吸', 'ふくしきこきゅう', 'はらしきこきゅう'],
  'thoracic-breathing': ['胸式呼吸', 'ソラシック', '胸部呼吸', '胸の呼吸', 'きょうしきこきゅう', 'そらしつく'],
  'complete-yoga-breathing': ['完全なヨガ呼吸', '完全呼吸', 'ディルガ', 'dirgha', 'かんぜんこきゅう', 'かんぜんなよかこきゅう'],
  'brahmari': ['ブラマリ', 'ハチの呼吸', 'bhramari', '蜂の呼吸', 'ふらまり', 'はちのこきゅう'],
  'anuloma-viloma': ['アヌローマ', 'ナーディー', '片鼻呼吸', 'anuloma', 'nadi shodhana', 'あぬろーま', 'なーでー', 'かたはなこきゅう'],
};

const BREATHWORK_NAME_PATTERNS: Array<[string, RegExp]> = [
  ['box-breathing', /box.?breathing|ほっくすふりーひんく|ほっくす呼吸|箱の呼吸/i],
  ['abdominal-breathing', /腹式呼吸|アフトミナル|腹部呼吸|お腹の呼吸|ふくしきこきゅう|はらしきこきゅう/i],
  ['thoracic-breathing', /胸式呼吸|そらしつく|胸部呼吸|胸の呼吸|きょうしきこきゅう/i],
  ['complete-yoga-breathing', /完全なヨガ呼吸|完全呼吸|ているか|dirgha|かんぜんこきゅう/i],
  ['brahmari', /ふらまり|はちの呼吸|bhramari|蜂の呼吸|ふらまりこきゅう/i],
  ['anuloma-viloma', /あぬろーま|なーでー|片鼻呼吸|anuloma|nadi.?shodhana|かたはなこきゅう/i],
  // 2026-12-17: カタログに「クンバカ入門」があるのに、どの名前からも引けなかった。
  ['kumbhaka-intro', /クンバカ|くんばか|kumbhaka|息を止める|保息/i],
];

export function extractBreathworkId(text: string): string | null {
  const normalized = normalizeInput(text);
  // normalizeInput はカタカナをひらがなに直して長音を消すため（「山のポーズ」→「山のぽず」）、
  // カタカナで書かれた見出しは正規化後の文字列には一度も当たらなかった。素のままの入力でも照合する。
  const raw = text.trim();
  for (const [id, pattern] of BREATHWORK_NAME_PATTERNS) {
    if (pattern.test(raw) || pattern.test(normalized)) return id;
  }
  const lower = normalized.toLowerCase();
  for (const [id, aliases] of Object.entries(BREATHWORK_ALIASES)) {
    for (const alias of aliases) {
      if (normalized.includes(normalizeInput(alias)) || lower.includes(alias.toLowerCase())) return id;
    }
  }
  return null;
}

const MEDITATION_ALIASES: Record<string, string[]> = {
  'susokukan-5min': ['数息観', 'すうそくかん', 'すそくかん', 'スウソクカン', 'スウソク観', 'すうそく観', 'すそく観', 'susokukan', '呼吸を数える瞑想', 'すうそくかん'],
  'mindfulness-5min': ['マインドフルネス', 'マインドフルネス瞑想', 'mindfulness', 'まいんとふるねす', 'まいんとふるねすめいそう', '今ここの瞑想'],
  'yoga-nidra-3m30s': ['ヨガニードラ3分', 'ヨガニードラ3分30秒', 'yoga nidra 3', 'よがにーどら3分', 'ニードラ3分'],
  'yoga-nidra-10min': ['ヨガニードラ10分', 'yoga nidra 10', 'よがにーどら10分', 'ニードラ10分'],
};

const MEDITATION_NAME_PATTERNS: Array<[string, RegExp]> = [
  ['susokukan-5min', /数息観|すうそくかん|すそくかん|すうそく観|すそく観|susokukan|呼吸を数える.*瞑想/i],
  ['mindfulness-5min', /まいんとふるねす|mindfulness|今ここ.*瞑想|まいんとふるねすめいそう/i],
  ['yoga-nidra-3m30s', /よがにーとら.*3分|yoga.?nidra.*3\.?5|にーとら.*3分/i],
  ['yoga-nidra-10min', /よがにーとら.*10分|yoga.?nidra.*10|にーとら.*10分/i],
  ['yoga-nidra-3m30s', /^よがにーとら$|^yoga.?nidra$/i],
];

export function extractMeditationId(text: string): string | null {
  const normalized = normalizeInput(text);
  // normalizeInput はカタカナをひらがなに直して長音を消すため（「山のポーズ」→「山のぽず」）、
  // カタカナで書かれた見出しは正規化後の文字列には一度も当たらなかった。素のままの入力でも照合する。
  const raw = text.trim();
  for (const [id, pattern] of MEDITATION_NAME_PATTERNS) {
    if (pattern.test(raw) || pattern.test(normalized)) return id;
  }
  for (const [id, aliases] of Object.entries(MEDITATION_ALIASES)) {
    for (const alias of aliases) {
      if (normalized.includes(normalizeInput(alias))) return id;
    }
  }
  return null;
}

export type PracticeDomain = 'asana' | 'pranayama' | 'dhyana' | 'sequence';

export type KnowledgeDomain = 'yoga_general' | 'asana' | 'breathwork' | 'meditation' | 'safety_sensitive' | 'user_state' | 'casual';

const BREATHWORK_DOMAIN_PATTERNS: RegExp[] = [
  /プラーナーヤーマ|プラナヤマ|pranayama|prāṇāyāma/i,
  /腹式呼吸|ふくしきこきゅう|アブドミナル|abdominal.*breath/i,
  /胸式呼吸|胸郭呼吸|きょうしきこきゅう|そらしつく|thoracic.*breath/i,
  /完全なヨガ呼吸|完全呼吸|ディルガ|dirgha/i,
  /鎖骨呼吸|さこつこきゅう|clavicular/i,
  /呼吸筋|こきゅうきん|respiratory.*muscle/i,
  /横隔膜|おうかくまく|diaphragm/i,
  /肺|はい|lung/i,
  /呼吸の仕組み|呼吸の仕組|こきゅうのしくみ|respiratory.*system/i,
  /呼吸器系|こきゅうきけい/i,
  /ナーディー|nadi|アヌローマ|anuloma|片鼻呼吸/i,
  /ボックス.*呼吸|box.*breath/i,
  /ブラマリ|bhramari|蜂の呼吸/i,
  /ウジャーイー|ujayi|ujjayi/i,
  /バストリカー|bhastrika|フイゴ呼吸/i,
  /シータリー|シートカーリー|sitali|sitkari/i,
  /スーリヤ.*ベーダナ|チャンドラ.*ベーダナ|surya.*bheda|chandra.*bheda/i,
];

export function classifyKnowledgeDomain(text: string): KnowledgeDomain {
  const normalized = normalizeInput(text);
  for (const pattern of BREATHWORK_DOMAIN_PATTERNS) {
    if (pattern.test(normalized)) return 'breathwork';
  }
  return 'yoga_general';
}

const SEQUENCE_NAME_PATTERNS: Array<[string, RegExp]> = [
  ['surya-namaskar-ayush', /太陽礼拝|スーリヤ・ナマスカーラ|スーリヤナマスカラ|surya.?namaskar|surya.?namaskara|たいようれいはい/i],
];

export function extractSequenceId(text: string): string | null {
  const normalized = normalizeInput(text);
  for (const [id, pattern] of SEQUENCE_NAME_PATTERNS) {
    if (pattern.test(normalized)) return id;
  }
  return null;
}

export function detectPracticeDomain(text: string): PracticeDomain | null {
  if (extractSequenceId(text)) return 'sequence';
  if (extractBreathworkId(text)) return 'pranayama';
  if (extractMeditationId(text)) return 'dhyana';
  if (extractPoseId(text)) return 'asana';
  return null;
}

const YES_NO_FOLLOWUP_PATTERNS: Array<[RegExp, QuestionType]> = [
  [/呼吸法でしょ|呼吸法.*よね|呼吸法.*ですよね|呼吸法.*じゃない/, 'definition'],
  [/鼻から吸う/, 'breathing'],
  [/鼻から.*吸う|吸うの/, 'breathing'],
  [/吐くの|はくの/, 'breathing'],
  [/止めるの|とめるの/, 'breathing_pattern'],
  [/目を閉じる|目をとじる/, 'focus_point'],
  [/数えるの|かぞえるの/, 'focus_point'],
  [/一から戻る|一から.*もとる|いちからもとる/, 'distraction_handling'],
];

export function classifyAsYesNoFollowup(text: string): QuestionType | null {
  const normalized = normalizeInput(text);
  if (normalized.length > 25) return null;
  for (const [pattern, qt] of YES_NO_FOLLOWUP_PATTERNS) {
    if (pattern.test(normalized)) return qt;
  }
  return null;
}

export interface EntityResolution {
  domain: PracticeDomain | null;
  poseId: string | null;
  breathworkId: string | null;
  meditationId: string | null;
  sequenceId: string | null;
  questionType: QuestionType;
  isYesNoFollowup: boolean;
  usedActiveTopic: boolean;
}

export function resolveEntity(
  text: string,
  activeDomain?: PracticeDomain | null,
  activePoseId?: string | null,
  activeBreathworkId?: string | null,
  activeMeditationId?: string | null,
): EntityResolution {
  const bwId = extractBreathworkId(text);
  const medId = extractMeditationId(text);
  const poseId = extractPoseId(text);
  const seqId = extractSequenceId(text);
  const yn = classifyAsYesNoFollowup(text);
  const qt = classifyQuestionType(text);

  let usedActiveTopic = false;

  if (seqId) {
    const effectiveQt = (yn === 'definition') ? yn : (qt === 'general' ? 'definition' : qt);
    return { domain: 'sequence', poseId: null, breathworkId: null, meditationId: null, sequenceId: seqId, questionType: effectiveQt, isYesNoFollowup: yn !== null, usedActiveTopic: false };
  }
  if (bwId) {
    const effectiveQt = (yn === 'definition') ? yn : (qt === 'general' ? (yn ?? (/では/.test(normalizeInput(text)) ? 'definition' : 'definition')) : qt);
    return { domain: 'pranayama', poseId: null, breathworkId: bwId, meditationId: null, sequenceId: null, questionType: effectiveQt, isYesNoFollowup: yn !== null, usedActiveTopic: false }; }
  if (medId) {
    const effectiveQt = (yn === 'definition') ? yn : (qt === 'general' ? (yn ?? (/では/.test(normalizeInput(text)) ? 'definition' : 'definition')) : qt);
    return { domain: 'dhyana', poseId: null, breathworkId: null, meditationId: medId, sequenceId: null, questionType: effectiveQt, isYesNoFollowup: yn !== null, usedActiveTopic: false }; }
  if (poseId) {
    const effectiveQt = (yn === 'definition') ? yn : (qt === 'general' ? (yn ?? (/では/.test(normalizeInput(text)) ? 'definition' : 'definition')) : qt);
    return { domain: 'asana', poseId, breathworkId: null, meditationId: null, sequenceId: null, questionType: effectiveQt, isYesNoFollowup: yn !== null, usedActiveTopic: false }; }

  if (yn !== null && activeDomain) {
    usedActiveTopic = true;
    return { domain: activeDomain, poseId: activePoseId ?? null, breathworkId: activeBreathworkId ?? null, meditationId: activeMeditationId ?? null, sequenceId: null, questionType: yn, isYesNoFollowup: true, usedActiveTopic: true };
  }

  if (qt !== 'general' && activeDomain) {
    const hasEntity = activePoseId || activeBreathworkId || activeMeditationId;
    if (hasEntity) {
      usedActiveTopic = true;
      return { domain: activeDomain, poseId: activePoseId ?? null, breathworkId: activeBreathworkId ?? null, meditationId: activeMeditationId ?? null, sequenceId: null, questionType: qt, isYesNoFollowup: false, usedActiveTopic: true };
    }
  }

  return { domain: null, poseId: null, breathworkId: null, meditationId: null, sequenceId: null, questionType: qt, isYesNoFollowup: false, usedActiveTopic: false };
}

export function routeConversation(
  rawInput: string,
): { intent: ConversationIntent; safetyHit: string | null; normalized: string; debug: ConversationRouterDebug } {
  const normalized = normalizeForSafety(rawInput.trim());
  const safetyHit = detectSafetyKeyword(rawInput);
  const intent = classifyIntent(rawInput);
  const responseSource: ResponseSource = safetyHit ? 'safety_gate' : 'conversation_template';
  return {
    intent,
    safetyHit,
    normalized,
    debug: {
      rawInput,
      normalizedInput: normalized,
      safetyResult: safetyHit,
      intent,
      responseSource,
    },
  };
}
