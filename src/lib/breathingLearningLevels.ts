import data from '../data/breathingLearningLevels.json';

/*
  2026-12-26: 呼吸検定（一般向け）と呼吸マネージャー（専門資格）は、同じ教材を使う。
  教材を二重に作らず、1件ずつに「どの学習で使うか」を付ける。1件に複数付いてよい。

  ここに置くのは教材IDと区分だけ。試験の問題と正解は、公開リポジトリに置かない。
  区分は案で、監修は受けていない。教材の公開・非公開は、この区分では変えない。
*/

export const LEARNING_LEVELS = [
  { level: 0, label: '一般公開・無料体験' },
  { level: 1, label: '呼吸検定' },
  { level: 2, label: '呼吸マネージャー' },
  { level: 3, label: '専門家向け継続教育' },
] as const;

export type LearningLevel = (typeof LEARNING_LEVELS)[number]['level'];
export type LearningAssetKind = 'figure' | 'knowledge' | 'breathwork';

const levels = data.levels as Record<string, LearningLevel[]>;

export function learningAssetKind(id: string): LearningAssetKind | null {
  if (/^BM-CH\d{2}-A\d{3}$/.test(id)) return 'figure';
  if (/^K\d{3}$/.test(id)) return 'knowledge';
  if (/^C\d{3}$/.test(id)) return 'breathwork';
  return null;
}

/** 付いている区分。登録の無いIDは空（勝手にどこかの範囲へ入れない）。 */
export function levelsOf(id: string): LearningLevel[] {
  return levels[id] ?? [];
}

export function isInLevel(id: string, level: LearningLevel): boolean {
  return levelsOf(id).includes(level);
}

export function assetIdsInLevel(level: LearningLevel, kind?: LearningAssetKind): string[] {
  return Object.keys(levels).filter((id) => isInLevel(id, level) && (!kind || learningAssetKind(id) === kind));
}

/**
 * 区分の絞り込みを画面に出してよいか。確認用の画面だけで出す。
 * 出す先を書き並べる形にして、知らないホスト（本番を含む）では出さない。
 */
export function showLearningLevels(hostname: string): boolean {
  return hostname === 'localhost'
    || hostname === '127.0.0.1'
    || /^deploy-preview-\d+--[a-z0-9-]+\.netlify\.app$/.test(hostname);
}
