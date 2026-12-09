// User-approved edits to the protected src/components/ResultPage.tsx.
// - 2026-12-09 (owner feedback from users: "AI診断の結果が良くわからない"):
//   the recommended practice's guide showed 準備中 although it exists (ブラーマリー),
//   empty listing sections (all 0件) filled the page, STEP numbers skipped, and an
//   internal design note was visible. Each pair is [approved text, original text].
export const APPROVED_RESULT_PAGE_EDITS: ReadonlyArray<readonly [string, string]> = [
  ["import { getBreathworkEntry, type BreathworkCatalogEntry, type BreathworkPattern } from '../lib/breathworkCatalog';\nimport { getCatalogEntry } from '../lib/poseCatalog';\nimport { getMeditationEntry } from '../lib/meditationCatalog';\n", "import { getBreathworkEntry, type BreathworkCatalogEntry, type BreathworkPattern } from '../lib/breathworkCatalog';\n"],
  ["  // A practice that exists in the catalogs is available even when the knowledge resolver has no entry for it (e.g. ブラーマリー).\n  const catalogId = resolution.catalogId ?? (pose.poseId && (getBreathworkEntry(pose.poseId) || getCatalogEntry(pose.poseId) || getMeditationEntry(pose.poseId)) ? pose.poseId : null);\n  const poseAvailable = pose.poseId != null && catalogId != null;\n  const hasListings = result.allRecommendedItems.length > 0;\n", "  const poseAvailable = pose.poseId != null && resolution.catalogId != null && resolution.catalogId !== undefined;\n"],
  ["      onOpenBreathworkGuide(catalogId!);\n    } else {\n      onOpenPoseGuide(catalogId ?? null);\n", "      onOpenBreathworkGuide(resolution.catalogId!);\n    } else {\n      onOpenPoseGuide(resolution.catalogId ?? null);\n"],
  ["      {!hasListings && (\n        <section className=\"panel result-section\">\n          <div className=\"result-section-heading\">\n            <span className=\"result-step-badge\">教室・先生</span>\n            <h3>近くの教室・先生・イベント</h3>\n            <p className=\"result-section-copy\">掲載の準備中です。掲載が始まったら、診断結果に合う教室・先生・イベントをここでご案内します。</p>\n          </div>\n        </section>\n      )}\n\n      {hasListings && (<>\n      {/* 3. おすすめスクール */}\n      <CardList", "      {/* 3. おすすめスクール */}\n      <CardList"],
  ["        stepLabel=\"スクール\"\n", "        stepLabel=\"STEP 3\"\n"],
  ["        stepLabel=\"先生\"\n", "        stepLabel=\"STEP 4\"\n"],
  ["        stepLabel=\"イベント\"\n", "        stepLabel=\"STEP 5\"\n"],
  ["        stepLabel=\"ヨガクラブ\"\n        description=\"地域で継続しやすい交流先やコミュニティ候補です。\"\n      />\n      </>)}\n", "        stepLabel=\"STEP 7\"\n        description=\"地域で継続しやすい交流先やコミュニティ候補です。\"\n      />\n"],
  ["            <span className=\"result-step-badge\">学びを深める</span>\n            <h3>プロYoga検定</h3>", "            <span className=\"result-step-badge\">STEP 8</span>\n            <h3>プロYoga検定導線</h3>"],
  ["            直近の診断結果はマイページに保存されます。\n", "            直近の診断結果はマイページに保存されます。将来的には、履歴をさらに蓄積しながら変化を見比べられる構造へ広げやすい形を想定しています。\n"],
];

export function revertApprovedResultPageEdits(source: string): string {
  return APPROVED_RESULT_PAGE_EDITS.reduce((s, [approved, original]) => s.replace(approved, original), source);
}
