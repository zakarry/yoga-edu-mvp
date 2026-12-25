// User-approved edits to the protected src/services/safetyAndIntent.ts.
// - 2026-12-10 (owner approved in chat: 「進めていいよ」): 「ゴルフについて教えて」 and other plain
//   「〇〇について教えて」 questions were routed to the back-pain general-information reply.
//   Without a body/pain word they are now knowledge questions; body/pain questions keep the
//   safety general-information reply. Each pair is [approved text, original text].
// - 2026-12-16 (owner: AI先生の実機確認で「瞑想してみたい」が実践として扱われないと判明):
//   (1) 「瞑想してみたい」は「したい」を連続した文字列として含まないため isPracticeRequest を素通りしていた。
//       やりたい形の語尾をまとめた PRACTICE_WISH_MARKERS を足し、呼吸・アーサナ・瞑想の3分岐で共有する。
//   (2) normalizeInput は長音を消してひらがなに直すので「アーサナ」は「あさな」で届く。そのため
//       includes('アーサナ') の分岐は正規化後の入力に一度も当たっていなかった（既存の不具合）。
//       「あさな」でも拾うようにした。判定の対象語とそれ以外の分岐は変えていない。
// - 2026-12-17 (owner: 実機で「ストレス」と送った返答を見て「この会話はどうなんだろう？」):
//   一語の訴え（ストレス・不安・肩こり等）が knowledge_question になり、辞書的な説明と
//   「※教材に該当する項目がないため…」が返っていた。BARE_STATE_PATTERNS を足して user_state に回す。
//   説明を求めている場合（「ストレスとは」）は知識質問のまま。安全判定は手前にあるので影響しない。
// - 2026-12-17 (owner: 「まだ」—ラ行の調査中に見つかった2件):
//   (1) POSE/BREATHWORK/MEDITATION_NAME_PATTERNS はカタカナで書かれているのに、
//       normalizeInput 後の文字列だけと照合していた。「山のポーズ」は「山のぽず」になるため
//       一度も当たらず、18ポーズ中14が自分の名前で引けなかった。素の入力とも照合する。
//   (2) /前屈/(uttanasana) が /座って前屈/(paschimottanasana) より先にあり、
//       「座って前屈」で立位の前屈が返っていた。順番を入れ替える。
//   (3) 「休息のポーズ」が balasana と savasana の両方に書かれ、先の balasana が勝っていた。
//   (4) 椅子・ねじった椅子・戦士II・花輪・半分の魚の王・仰向けのねじり、そして「クンバカ入門」は
//       見出しが1行も無く、名前で呼んでも始められなかった。追加する。
// - 2026-12-17 (owner: 「ラ行の変換表もお願いします」):
//   KATAKANA_HIRAGANA からラ行（ラリルレロ）が抜けており、カタカナ→ひらがなの正規化が
//   途中までしか働いていなかった。ヮ もあわせて追加する。
export // - 2026-12-19 (実機の会話で判明): 「気持ちが少し楽になりました」「終わりました」が
//   knowledge_question になり、「※教材に該当する項目がないため…」が相槌にも付いていた。
//   「ます」だけを見ていて過去形「〜ました」を取りこぼしていたため。Newest first.
// - 2026-12-20 (owner: ChatGPTのレビューを受けて「やって」): 「ヨガを初めてする人は、何から
//   始めればいいですか？」が casual_conversation になり、聞き返しで終わっていた。初めての人の
//   言い方を isPracticeRequest で拾う。説明を求める形（「〜について教えて」）は知識質問のまま。
// - 2026-12-25 (owner: 「習いたい」を「痛い」と読む誤りの修正を承認):
//   いたいの読み分けをサーバーと同じ決まり（currentTurnPolicy）に寄せ、「胸が苦しい」も拾う。
const APPROVED_INTENT_EDITS: ReadonlyArray<readonly [string, string]> = [
  ["import { assessCurrentTurn, normalizePain } from '../../supabase/functions/_shared/currentTurnPolicy';\n\n", ""],
  ["const HIRAGANA_TO_KANJI: Array<[RegExp, string]> = [\n  [/しびれ/g, 'しびれ'],\n", "const HIRAGANA_TO_KANJI: Array<[RegExp, string]> = [\n  [/いたい/g, '痛い'],\n  [/いたみ/g, '痛み'],\n  [/いたむ/g, '痛む'],\n  [/しびれ/g, 'しびれ'],\n"],
  ["  // 「習いたい」を「痛い」と読まないよう、いたいの読み分けはサーバーと同じ決まりを使う。\n  let result = normalizePain(text);\n", "  let result = text;\n"],
  ["  return RED_FLAG_PATTERNS.some((pat) => text.includes(pat)) || assessCurrentTurn(text).safety === 'red_flag';\n", "  return RED_FLAG_PATTERNS.some((pat) => text.includes(pat));\n"],
  ["  // 「胸が苦しい」のように語の一覧に無い症状も、サーバーと同じ判定で拾う。\n  return assessCurrentTurn(text).safety === 'none' ? null : '症状';\n", "  return null;\n"],
  ["// 2026-12-20: 「ヨガを初めてする人は、何から始めればいいですか？」が雑談と判定され、\n// 「何か知りたいことがありますか？」と聞き返して終わっていた。すでに何から始めるかを\n// 聞かれているのに、受け止めずに返している状態だった。最初に打つ言い方を実践の相談として扱う。\nconst BEGINNER_START_PATTERNS = [\n  '何から', '何を始め', '何をすれば', '何をしたら',\n  'どこから始め', 'どこからはじめ',\n  '始めればいい', 'はじめればいい', '始めたらいい', 'はじめたらいい',\n  '最初に何', '最初は何',\n];\n\n/** 初めての人の「何から始めれば」。返事で最初の一つを名指しするために使う。 */\nexport function isBeginnerStartQuestion(text: string): boolean {\n  return BEGINNER_START_PATTERNS.some((pat) => text.includes(pat));\n}\n\nexport function isPracticeRequest(text: string): boolean {\n  if (/\\d+\\s*分/.test(text)) return true;\n  if (isBeginnerStartQuestion(text)) return true;", "export function isPracticeRequest(text: string): boolean {\n  if (/\\d+\\s*分/.test(text)) return true;"],
  ["    // 2026-12-19: 「終わりました」「肩が少し楽になりました」のような報告が、\n    // 「ます」に当たらず検索語とみなされ、教材の注釈が付いていた。\n    // 「まし」「ませ」も文の形として数える。\n    const looksLikeKeyword = !normalized.includes('です') && !normalized.includes('ます')\n      && !normalized.includes('まし') && !normalized.includes('ませ')\n      && !normalized.includes('たい') && !normalized.includes('のですが');", "    const looksLikeKeyword = !normalized.includes('です') && !normalized.includes('ます')\n      && !normalized.includes('たい') && !normalized.includes('のですが');"],
  ["  'ヤ':'や','ユ':'ゆ','ヨ':'よ','ワ':'わ','ヲ':'を','ン':'ん',\n  // 2026-12-17: ラ行がまるごと抜けていた。「ストレス」が「すとレす」、\n  // 「プラーナーヤーマ」が「ぷラなやま」になり、正規化が用途を果たしていなかった。\n  'ラ':'ら','リ':'り','ル':'る','レ':'れ','ロ':'ろ','ヮ':'ゎ',\n", "  'ヤ':'や','ユ':'ゆ','ヨ':'よ','ワ':'わ','ヲ':'を','ン':'ん',\n"],
  ["  // 「休息のポーズ」はカタログ上 savasana の名前。ここに重複して書かれていたため、\n  // 先に並ぶ balasana が勝ってチャイルドポーズが返っていた。\n  ['balasana', /チャイルドポーズ|バーラーサナ|balasana|チャイルド|チャイルドのポーズ/i],\n", "  ['balasana', /チャイルドポーズ|バーラーサナ|balasana|チャイルド|休息のポーズ|チャイルドのポーズ/i],\n"],
  ["  ['vajrasana', /金剛座|正座|ヴァジュラーサナ|vajrasana/i],\n  // 2026-12-17: 見出しが1行も無く、名前で呼んでも始められなかったポーズ。\n  // 「ねじった椅子」は、より広い「椅子のポーズ」より先に判定する。\n  ['parivrtta-utkatasana', /ねじった椅子|パリヴリッタウトカターサナ|parivrtta.?utkatasana/i],\n  ['utkatasana', /椅子のポーズ|いすのポーズ|ウトカターサナ|utkatasana/i],\n  ['virabhadrasana-2', /戦士のポーズ\\s*(?:2|II|二)|ヴィーラバドラーサナ|virabhadrasana/i],\n  ['malasana', /花輪のポーズ|マラーサナ|malasana|しゃがむポーズ/i],\n  ['ardha-matsyendrasana', /半分の魚の王|アルダマツヤエンドラーサナ|ardha.?matsyendra|座ったねじり/i],\n  ['jathara-parivartanasana', /仰向けのねじり|寝たままねじり|ジャタラパリヴァルタナーサナ|jathara/i],\n];\n", "  ['vajrasana', /金剛座|正座|ヴァジュラーサナ|vajrasana/i],\n];\n"],
  ["  ['anuloma-viloma', /あぬろーま|なーでー|片鼻呼吸|anuloma|nadi.?shodhana|かたはなこきゅう/i],\n  // 2026-12-17: カタログに「クンバカ入門」があるのに、どの名前からも引けなかった。\n  ['kumbhaka-intro', /クンバカ|くんばか|kumbhaka|息を止める|保息/i],\n];\n", "  ['anuloma-viloma', /あぬろーま|なーでー|片鼻呼吸|anuloma|nadi.?shodhana|かたはなこきゅう/i],\n];\n"],
  ["  // 「座って前屈」は、より広い /前屈/ より先に判定する。順番が逆だと\n  //（パシュチモッターナーサナのつもりが）立位のウッターナーサナが返っていた。\n  ['paschimottanasana', /座って前屈|パスチモッターナーサナ|paschimottanasana|座.*前屈/i],\n  ['uttanasana', /前屈|ウッターナーサナ|uttanasana|やさしい前屈/i],\n  ['balasana', /チャイルドポーズ|バーラーサナ|balasana|チャイルド|休息のポーズ|チャイルドのポーズ/i],\n  ['catcow', /猫と牛|キャットカウ|猫牛|cat.?cow|マジャリア|ビティラ/i],\n", "  ['uttanasana', /前屈|ウッターナーサナ|uttanasana|やさしい前屈/i],\n  ['balasana', /チャイルドポーズ|バーラーサナ|balasana|チャイルド|休息のポーズ|チャイルドのポーズ/i],\n  ['catcow', /猫と牛|キャットカウ|猫牛|cat.?cow|マジャリア|ビティラ/i],\n  ['paschimottanasana', /座って前屈|パスチモッターナーサナ|paschimottanasana|座.*前屈/i],\n"],
  ["export function extractPoseId(text: string): string | null {\n  const normalized = normalizeInput(text);\n  // normalizeInput はカタカナをひらがなに直して長音を消すため（「山のポーズ」→「山のぽず」）、\n  // カタカナで書かれた見出しは正規化後の文字列には一度も当たらなかった。素のままの入力でも照合する。\n  const raw = text.trim();\n  for (const [id, pattern] of POSE_NAME_PATTERNS) {\n    if (pattern.test(raw) || pattern.test(normalized)) return id;\n  }\n", "export function extractPoseId(text: string): string | null {\n  const normalized = normalizeInput(text);\n  for (const [id, pattern] of POSE_NAME_PATTERNS) {\n    if (pattern.test(normalized)) return id;\n  }\n"],
  ["export function extractBreathworkId(text: string): string | null {\n  const normalized = normalizeInput(text);\n  // normalizeInput はカタカナをひらがなに直して長音を消すため（「山のポーズ」→「山のぽず」）、\n  // カタカナで書かれた見出しは正規化後の文字列には一度も当たらなかった。素のままの入力でも照合する。\n  const raw = text.trim();\n  for (const [id, pattern] of BREATHWORK_NAME_PATTERNS) {\n    if (pattern.test(raw) || pattern.test(normalized)) return id;\n  }\n", "export function extractBreathworkId(text: string): string | null {\n  const normalized = normalizeInput(text);\n  for (const [id, pattern] of BREATHWORK_NAME_PATTERNS) {\n    if (pattern.test(normalized)) return id;\n  }\n"],
  ["export function extractMeditationId(text: string): string | null {\n  const normalized = normalizeInput(text);\n  // normalizeInput はカタカナをひらがなに直して長音を消すため（「山のポーズ」→「山のぽず」）、\n  // カタカナで書かれた見出しは正規化後の文字列には一度も当たらなかった。素のままの入力でも照合する。\n  const raw = text.trim();\n  for (const [id, pattern] of MEDITATION_NAME_PATTERNS) {\n    if (pattern.test(raw) || pattern.test(normalized)) return id;\n  }\n", "export function extractMeditationId(text: string): string | null {\n  const normalized = normalizeInput(text);\n  for (const [id, pattern] of MEDITATION_NAME_PATTERNS) {\n    if (pattern.test(normalized)) return id;\n  }\n"],
  ["// 一語で状態だけを言われたときに拾う（「ストレス」「不安」「肩こり」など）。\n// USER_STATE_PATTERNS は「ストレスが溜ま」のように語尾まで揃わないと当たらず、\n// 一語の訴えが知識質問として扱われ、辞書的な説明と「教材に該当する項目がない」が\n// 返っていた（2026-12-17 実機で判明）。\n// 「ストレスとは」のように説明を求めている場合は知識質問のまま扱う。\nconst BARE_STATE_PATTERNS = [\n  'ストレス', '不安', 'イライラ', 'いらいら', '緊張',\n  '眠れない', '寝れない', '寝付けない', '寝つけない',\n  '落ち込', '憂鬱', 'ゆううつ', '気分が重', '元気が出な',\n  '肩こり', '首こり', 'だるさ',\n];\n\n", ""],
  ["  for (const pat of USER_STATE_PATTERNS) {\n    if (normalized.includes(pat)) return 'user_state';\n  }\n\n  if (!isExplanationIntent(normalized)) {\n    for (const pat of BARE_STATE_PATTERNS) {\n      if (normalized.includes(pat)) return 'user_state';\n    }\n  }\n\n  if (isExplanationIntent(normalized)) return 'knowledge_question';\n", "  for (const pat of USER_STATE_PATTERNS) {\n    if (normalized.includes(pat)) return 'user_state';\n  }\n\n  if (isExplanationIntent(normalized)) return 'knowledge_question';\n"],
  ["// 「瞑想してみたい」は「したい」を含まない（し・て・み・た・い）。\n// そのため利用者が自然に打つ言い方を取りこぼしていた（2026-12-16 に実機で判明）。\n// やりたい形を表す語尾をまとめて見る。\nconst PRACTICE_WISH_MARKERS = ['中心', '多め', '増や', 'したい', 'してみたい', 'やりたい', 'やってみたい'];\nfunction wantsToPractice(text: string): boolean {\n  return PRACTICE_WISH_MARKERS.some((marker) => text.includes(marker));\n}\n\n", ''],
  ["  if (text.includes('呼吸') && wantsToPractice(text)) return true;\n  // normalizeInput は長音を消してひらがなに直すため「アーサナ」は「あさな」で届く。\n  if ((text.includes('アーサナ') || text.includes('あさな')) && wantsToPractice(text)) return true;\n  if (text.includes('瞑想') && wantsToPractice(text)) return true;\n", "  if (text.includes('呼吸') && (text.includes('中心') || text.includes('多め') || text.includes('増や') || text.includes('したい') || text.includes('やりたい'))) return true;\n  if (text.includes('アーサナ') && (text.includes('中心') || text.includes('多め') || text.includes('増や') || text.includes('したい'))) return true;\n  if (text.includes('瞑想') && (text.includes('中心') || text.includes('多め') || text.includes('増や') || text.includes('したい'))) return true;\n"],
  ["const PLAIN_TOPIC_PATTERNS = ['について教えて', 'について説明', 'について知りたい'];\n\nfunction isPlainTopicQuestion(text: string): boolean {\n  const matched = GENERAL_INFO_PATTERNS.filter((pat) => text.includes(pat));\n  if (/痛|腰|肩|膝|首|背中|股関節|しびれ|病|症|不調|妊娠/.test(text)) return false;\n  return matched.length > 0 && matched.every((pat) => PLAIN_TOPIC_PATTERNS.includes(pat));\n}\n\n", ''],
  ["  // Without a safety keyword, 「〇〇について教えて」 is a plain topic question\n  // (e.g. ゴルフ, 太陽礼拝), not a request about pain or a body concern.\n  if (isGeneralInfoRequest(normalized) && !isPlainTopicQuestion(normalized)) return 'safety_general_information';\n", "  if (isGeneralInfoRequest(normalized)) return 'safety_general_information';\n"],
];

export function revertApprovedIntentEdits(source: string): string {
  return APPROVED_INTENT_EDITS.reduce((s, [approved, original]) => s.replace(approved, original), source);
}
