// User-approved edits to the protected src/components/ResultPage.tsx.
// - 2026-12-09 (owner feedback from users: "AI診断の結果が良くわからない"):
//   the recommended practice's guide showed 準備中 although it exists (ブラーマリー),
//   empty listing sections (all 0件) filled the page, STEP numbers skipped, and an
//   internal design note was visible. Each pair is [approved text, original text].
// - 2026-12-09 ("この数字の意味が解らない"): the score section explains the 0-100 scale in plain
//   words, and each card shows " / 100" and a band (これから伸ばせる / 育ちつつある / よく育っている).
// - 2026-12-10 (owner: "数字の理由はまだ改善点がありそう" → 「やって」): one line at the top names the lowest
//   score as the place to grow and ties it to the recommended practice; that score card is marked.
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
  ["                診断で答えた経験・運動習慣・目標・体の状態から計算した、0〜100の目安です。数字が高いほど、その面がすでに育っている（または今の目標と重なっている）ことを表します。低いところは「これから伸ばせるところ」です。体力測定や医学的な検査ではありません。\n", "                初心者でも見やすいように、身体・心・呼吸・理解・実践の5つにまとめています。より細かな8項目の見直しはマイページで確認できます。\n"],
  ["                <span className=\"result-score-label\">{item.label}</span>\n                <strong>{item.value}<small className=\"result-score-max\"> / 100</small></strong>\n                <span className=\"result-score-band\">{item.value >= 70 ? 'よく育っている' : item.value >= 50 ? '育ちつつある' : 'これから伸ばせる'}</span>\n", "                <span className=\"result-score-label\">{item.label}</span>\n                <strong>{item.value}</strong>\n"],
  ["  // The lowest of the five scores is the one place to grow first; say it in one line at the top.\n  const focusScore = scoreSummary.length > 0 ? scoreSummary.reduce((low, item) => (item.value < low.value ? item : low)) : null;\n  const focusMatchesPractice = focusScore != null && ((focusScore.key === 'breath' && isPranayama) || (focusScore.key === 'body' && isAsana) || (focusScore.key === 'mind' && !isAsana && !isPranayama));\n  const handleGuideClick = () => {\n    if (!poseAvailable) return;", "  const handleGuideClick = () => {\n    if (!poseAvailable) return;"],
  ["          {focusScore && (\n            <p className=\"result-focus-line\">\n              あなたの伸ばしどころは<strong>「{focusScore.label}」</strong><span className=\"result-focus-num\">（{focusScore.value} / 100）</span>。\n              {focusMatchesPractice ? `だから今日は「${pose.title}」から始めましょう。` : `まずは「${pose.title}」から始めましょう。`}\n            </p>\n          )}\n          <div className=\"result-focus-card\">\n            <span className=\"result-focus-label\">まずはこれをやってみましょう</span>", "          <div className=\"result-focus-card\">\n            <span className=\"result-focus-label\">まずはこれをやってみましょう</span>"],
  ["              <article key={item.key} className={`result-score-card${item.key === focusScore?.key ? ' is-focus' : ''}`}>\n                {item.key === focusScore?.key && <span className=\"result-score-focus-badge\">伸ばしどころ</span>}\n                <span className=\"result-score-label\">{item.label}</span>", "              <article key={item.key} className=\"result-score-card\">\n                <span className=\"result-score-label\">{item.label}</span>"],
];

export function revertApprovedResultPageEdits(source: string): string {
  return APPROVED_RESULT_PAGE_EDITS.reduce((s, [approved, original]) => s.replace(approved, original), source);
}
