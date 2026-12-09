// User-approved additive practices. The practice-core baseline still guards every
// pre-existing practice and every other line of the catalog source: the approved
// block is removed before hashing, and the new practice is checked by its own tests.
// - 2026-12-09 (approved by the owner in chat): クンバカ入門 (kumbhaka-intro),
//   a 4-4-8 breath-retention entry that reuses the recorded Box phase audio.
// - 2026-12-09 (approved by the owner in chat): 注意 text (`cautions`) for the six
//   existing breathwork entries. Only the cautions array and the 注意 row it fills
//   may differ from the baseline; everything else in those outputs is still guarded.
// - 2026-12-09 (approved by the owner in chat): 椅子のポーズ (utkatasana), 戦士のポーズII
//   (virabhadrasana-2) and 花輪のポーズ (malasana), with owner-supplied illustrations.
import { readFileSync } from 'node:fs';
import { revertApprovedResultPageEdits } from './approvedResultPageEdits';
import { revertApprovedIntentEdits } from './approvedIntentEdits';

export const APPROVED_NEW_PRACTICE_IDS: ReadonlyArray<string> = ['kumbhaka-intro', 'utkatasana', 'virabhadrasana-2', 'malasana'];
export const APPROVED_NEW_BREATH = { total: 1, active: 1 };
export const APPROVED_NEW_ASANA = { total: 3, active: 3 };

const KUMBHAKA_BLOCK = readFileSync(new URL('./approved-kumbhaka-intro.block.txt', import.meta.url), 'utf8');
const STRONG_ASANAS_BLOCK = readFileSync(new URL('./approved-strong-asanas.block.txt', import.meta.url), 'utf8');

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

export const APPROVED_CAUTION_IDS: ReadonlyArray<string> = [
  'box-breathing', 'abdominal-breathing', 'thoracic-breathing', 'complete-yoga-breathing', 'brahmari', 'anuloma-viloma',
];
const CAUTIONS_ARRAY = /    cautions: \[\n(?:      '[^'\n]+',\n)+    \],\n/g;

/** Returns the output row as it was before the approved 注意 text was added. */
export function revertApprovedCautions<T>(row: T): T {
  const copy = JSON.parse(JSON.stringify(row));
  if (copy?.kind === 'breath' && APPROVED_CAUTION_IDS.includes(copy.entry?.id)) {
    delete copy.entry.cautions;
    if (copy.concrete) copy.concrete.caution = '';
  }
  return copy;
}

export function revertApprovedPracticeAdditions(path: string, source: string): string {
  if (path === 'src/lib/breathworkCatalog.ts') return source.replace(KUMBHAKA_BLOCK, '').replace(CAUTIONS_ARRAY, '').replace(...CAUTIONS_FIELD);
  if (path === 'src/lib/poseCatalog.ts') return source.replace(STRONG_ASANAS_BLOCK, '').replace(...CAUTIONS_MAPPING);
  if (path === 'src/components/ResultPage.tsx') return revertApprovedResultPageEdits(source);
  if (path === 'src/services/safetyAndIntent.ts') return revertApprovedIntentEdits(source);
  return source;
}
