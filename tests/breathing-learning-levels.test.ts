import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  LEARNING_LEVELS, assetIdsInLevel, isInLevel, learningAssetKind, levelsOf, showLearningLevels,
} from '../src/lib/breathingLearningLevels';

const root = new URL('../', import.meta.url);
const file = JSON.parse(readFileSync(new URL('src/data/breathingLearningLevels.json', root), 'utf8'));
const source = JSON.parse(readFileSync(new URL('scripts/data/Boltに渡す_呼吸DB第5版.json', root), 'utf8')).data;

const sourceIds: string[] = [
  ...source.assets.map((a: { asset_id: string }) => a.asset_id),
  ...source.knowledge.map((k: { knowledge_id: string }) => k.knowledge_id),
  ...source.catalog.map((c: { catalog_id: string }) => c.catalog_id),
];

test('161図版・87解説・34呼吸法の全件に区分があり、余分なIDが無い', () => {
  assert.deepEqual(Object.keys(file.levels).sort(), [...sourceIds].sort());
  const count = (kind: string) => sourceIds.filter((id) => learningAssetKind(id) === kind).length;
  assert.deepEqual([count('figure'), count('knowledge'), count('breathwork')], [161, 87, 34]);
});

test('区分は0〜3だけで、重複なく1つ以上', () => {
  for (const id of sourceIds) {
    const l = levelsOf(id);
    assert.ok(l.length > 0, id);
    assert.deepEqual([...new Set(l)].sort(), l, id);
    assert.ok(l.every((x) => LEARNING_LEVELS.some((d) => d.level === x)), id);
  }
});

test('呼吸検定の範囲は、呼吸マネージャーの範囲に必ず含まれる', () => {
  for (const id of assetIdsInLevel(1)) assert.ok(isInLevel(id, 2), id);
});

test('安全に関わる解説は、一般公開から専門までの全部に入る', () => {
  // 息止めの扱い・中止の目安・睡眠で相談が必要なサイン
  for (const id of ['K016', 'K018', 'K040']) assert.deepEqual(levelsOf(id), [0, 1, 2, 3], id);
});

test('確認待ち・慎重に扱う呼吸法は、一般公開にも呼吸検定にも入れない', () => {
  // カパラバティ、4-7-8、息止めを伴うもの、手順が未記載のもの
  for (const id of ['C005', 'C007', 'C029', 'C030', 'C034']) {
    assert.ok(!isInLevel(id, 0) && !isInLevel(id, 1), id);
  }
});

test('登録の無いIDは、どの範囲にも入らない', () => {
  assert.deepEqual(levelsOf('K999'), []);
  assert.equal(isInLevel('K999', 0), false);
});

test('区分のデータに、IDと区分以外（問題・正解など）を入れない', () => {
  assert.deepEqual(Object.keys(file).sort(), ['levels', 'note']);
  for (const v of Object.values(file.levels) as unknown[][]) assert.ok(v.every((x) => typeof x === 'number'));
});

test('区分の絞り込みは、本番と知らないホストでは出ない', () => {
  for (const h of ['yogai.net', 'www.yogai.net', 'stupendous-capybara-4ddef2.netlify.app', 'main--stupendous-capybara-4ddef2.netlify.app', 'deploy-preview-1--x.netlify.app.example.com', '']) {
    assert.equal(showLearningLevels(h), false, h);
  }
  assert.equal(showLearningLevels('deploy-preview-220--stupendous-capybara-4ddef2.netlify.app'), true);
  assert.equal(showLearningLevels('127.0.0.1'), true);
});
