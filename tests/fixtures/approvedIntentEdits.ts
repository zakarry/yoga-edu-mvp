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
export const APPROVED_INTENT_EDITS: ReadonlyArray<readonly [string, string]> = [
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
