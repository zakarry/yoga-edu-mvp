// User-approved additive practices. The practice-core baseline still guards every
// pre-existing practice and every other line of the catalog source: the approved
// block is removed before hashing, and the new practice is checked by its own tests.
// - 2026-12-09 (approved by the owner in chat): クンバカ入門 (kumbhaka-intro),
//   a 4-4-8 breath-retention entry that reuses the recorded Box phase audio.
import { readFileSync } from 'node:fs';

export const APPROVED_NEW_PRACTICE_IDS: ReadonlyArray<string> = ['kumbhaka-intro'];
export const APPROVED_NEW_BREATH_ACTIVE = 1;

const KUMBHAKA_BLOCK = readFileSync(new URL('./approved-kumbhaka-intro.block.txt', import.meta.url), 'utf8');

// The optional `cautions` field lets a breathwork entry fill the existing 注意 row;
// entries without it keep the previous empty value, so their outputs are unchanged.
const CAUTIONS_FIELD: readonly [approved: string, original: string] = [
  '  voiceGuide: BreathworkVoiceGuide;\n  /** Shown in the practice 注意 row. */\n  cautions?: string[];\n  status: BreathworkStatus;\n}',
  '  voiceGuide: BreathworkVoiceGuide;\n  status: BreathworkStatus;\n}',
];
const CAUTIONS_MAPPING: readonly [approved: string, original: string] = [
  '    generalCautions: bw.cautions ?? [],\n',
  '    generalCautions: [],\n',
];

export function revertApprovedPracticeAdditions(path: string, source: string): string {
  if (path === 'src/lib/breathworkCatalog.ts') return source.replace(KUMBHAKA_BLOCK, '').replace(...CAUTIONS_FIELD);
  if (path === 'src/lib/poseCatalog.ts') return source.replace(...CAUTIONS_MAPPING);
  return source;
}
