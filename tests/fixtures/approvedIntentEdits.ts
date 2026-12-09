// User-approved edits to the protected src/services/safetyAndIntent.ts.
// - 2026-12-10 (owner approved in chat: 「進めていいよ」): 「ゴルフについて教えて」 and other plain
//   「〇〇について教えて」 questions were routed to the back-pain general-information reply.
//   Without a body/pain word they are now knowledge questions; body/pain questions keep the
//   safety general-information reply. Each pair is [approved text, original text].
export const APPROVED_INTENT_EDITS: ReadonlyArray<readonly [string, string]> = [
  ["const PLAIN_TOPIC_PATTERNS = ['について教えて', 'について説明', 'について知りたい'];\n\nfunction isPlainTopicQuestion(text: string): boolean {\n  const matched = GENERAL_INFO_PATTERNS.filter((pat) => text.includes(pat));\n  if (/痛|腰|肩|膝|首|背中|股関節|しびれ|病|症|不調|妊娠/.test(text)) return false;\n  return matched.length > 0 && matched.every((pat) => PLAIN_TOPIC_PATTERNS.includes(pat));\n}\n\n", ''],
  ["  // Without a safety keyword, 「〇〇について教えて」 is a plain topic question\n  // (e.g. ゴルフ, 太陽礼拝), not a request about pain or a body concern.\n  if (isGeneralInfoRequest(normalized) && !isPlainTopicQuestion(normalized)) return 'safety_general_information';\n", "  if (isGeneralInfoRequest(normalized)) return 'safety_general_information';\n"],
];

export function revertApprovedIntentEdits(source: string): string {
  return APPROVED_INTENT_EDITS.reduce((s, [approved, original]) => s.replace(approved, original), source);
}
