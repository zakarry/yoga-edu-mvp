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
// - 2026-12-11 (approved by the owner in chat: 「お願い」): three twists for the golf page —
//   ねじった椅子のポーズ, 半分の魚の王のポーズ (YK-0252) and 仰向けのねじりのポーズ, with owner-supplied illustrations.
import { readFileSync } from 'node:fs';
import { revertApprovedResultPageEdits } from './approvedResultPageEdits';
import { revertApprovedIntentEdits } from './approvedIntentEdits';

export const APPROVED_NEW_PRACTICE_IDS: ReadonlyArray<string> = ['kumbhaka-intro', 'utkatasana', 'virabhadrasana-2', 'malasana', 'parivrtta-utkatasana', 'ardha-matsyendrasana', 'jathara-parivartanasana'];
export const APPROVED_NEW_BREATH = { total: 1, active: 1 };
export const APPROVED_NEW_ASANA = { total: 6, active: 6 };

const KUMBHAKA_BLOCK = readFileSync(new URL('./approved-kumbhaka-intro.block.txt', import.meta.url), 'utf8');
const STRONG_ASANAS_BLOCK = readFileSync(new URL('./approved-strong-asanas.block.txt', import.meta.url), 'utf8');
const TWISTS_BLOCK = readFileSync(new URL('./approved-twists.block.txt', import.meta.url), 'utf8');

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

// 2026-12-10 (owner: 「ほかも直さないと困るよね」): every first-side instruction of an asana is spoken at any length,
// and second-side cues fire after the switch (scheduledAtSec counts remaining seconds). Pairs are [approved, original].
const ASANA_CUE_BUILDER_EDITS: ReadonlyArray<readonly [string, string]> = [
  ["    // Every first-side instruction is spoken (in order) so the pose is fully explained.\n    for (const cue of vg.firstRound) {\n      add({ type: 'voice', displayText: cue.text, speechText: cue.text, audioKey: cue.audioKey });\n    }", "    for (const cue of vg.firstRound) {\n      if (cue.at < halfSec - 5) {\n        add({ type: 'voice', displayText: cue.text, speechText: cue.text, audioKey: cue.audioKey });\n      }\n    }"],
  ["    // scheduledAtSec counts REMAINING seconds: rc.at seconds after the switch is halfSec - rc.at.\n    // (It was halfSec + rc.at, which fired second-side instructions before the switch.)\n    const secondRound = vg.secondRound ?? [];\n    for (const rc of secondRound) {\n      const at = halfSec - rc.at;\n      if (at > 16) {", "    const secondRound = vg.secondRound ?? [];\n    for (const rc of secondRound) {\n      const at = halfSec + rc.at;\n      if (at < totalSeconds - 15) {"],
  ["  // Every instruction of the pose is spoken in order, whatever the practice length.\n  for (const cue of vg.firstRound) {\n    add({ type: 'voice', displayText: cue.text, speechText: cue.text, audioKey: cue.audioKey });\n  }", "  for (const cue of vg.firstRound) {\n    if (cue.at < totalSeconds - 35) {\n      add({ type: 'voice', displayText: cue.text, speechText: cue.text, audioKey: cue.audioKey });\n    }\n  }"],
];

/** Practice outputs that changed with the edit above: the previously skipped instructions are now spoken. */
export const APPROVED_OUTPUT_HASHES: Readonly<Record<string, string>> = {
  'uttanasana': 'f64df59310519735ff1968bea70e6650fec419504cc1fc20a70757a5e77c02d0',
  'setu-bandhasana': 'f06aa4802979069ec9d9a3b0518f472588e870871f1bc394da9085d23d763d54',
  'bhujangasana': 'f6b93e1f0b2417b3592e3c56de3e8f8710e04ca3d896ad3a668012de18148a81',
  'trikonasana': 'f2f2d19749441b4f128d064eb3ad83d2fba659813a0113d109368ed87654ba88',
};

export function revertApprovedPracticeAdditions(path: string, source: string): string {
  if (path === 'src/lib/asanaCueBuilder.ts') return ASANA_CUE_BUILDER_EDITS.reduce((src, [approved, original]) => src.replace(approved, original), source);
  if (path === 'src/lib/breathworkCatalog.ts') return source.replace(KUMBHAKA_BLOCK, '').replace(CAUTIONS_ARRAY, '').replace(...CAUTIONS_FIELD);
  if (path === 'src/lib/poseCatalog.ts') return source.replace(TWISTS_BLOCK, '').replace(STRONG_ASANAS_BLOCK, '').replace(...CAUTIONS_MAPPING);
  if (path === 'src/components/ResultPage.tsx') return revertApprovedResultPageEdits(source);
  if (path === 'src/services/safetyAndIntent.ts') return revertApprovedIntentEdits(source);
  return source;
}
