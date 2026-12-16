import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPoseId, extractBreathworkId, extractMeditationId } from '../src/services/safetyAndIntent';
import { POSE_CATALOG } from '../src/lib/poseCatalog';
import { BREATHWORK_CATALOG } from '../src/lib/breathworkCatalog';

const probe = (n: string) => extractPoseId(n) ?? extractBreathworkId(n) ?? extractMeditationId(n);

test('カタログの各ポーズは、自分の日本語名で引ける', () => {
  const missed: string[] = [];
  for (const e of POSE_CATALOG as Array<{ id: string; nameJa: string }>) {
    if (e.id === 'test-pose') continue;
    if (probe(e.nameJa) !== e.id) missed.push(`${e.nameJa} → ${probe(e.nameJa) ?? 'なし'}`);
  }
  assert.deepEqual(missed, [], '名前で引けないポーズ');
});

test('カタログの各呼吸法は、自分の日本語名で引ける', () => {
  const missed: string[] = [];
  for (const e of BREATHWORK_CATALOG as Array<{ id: string; nameJa: string }>) {
    if (e.id === 'test-breathwork') continue;
    if (probe(e.nameJa) !== e.id) missed.push(`${e.nameJa} → ${probe(e.nameJa) ?? 'なし'}`);
  }
  assert.deepEqual(missed, [], '名前で引けない呼吸法');
});

test('広い名前に、狭い名前が飲み込まれない', () => {
  assert.equal(probe('座って前屈'), 'paschimottanasana');
  assert.equal(probe('前屈'), 'uttanasana');
  assert.equal(probe('ねじった椅子のポーズ'), 'parivrtta-utkatasana');
  assert.equal(probe('椅子のポーズ'), 'utkatasana');
  assert.equal(probe('休息のポーズ'), 'savasana');
  assert.equal(probe('チャイルドポーズ'), 'balasana');
});

test('クンバカは名前で引ける', () => {
  assert.equal(probe('クンバカ'), 'kumbhaka-intro');
  assert.equal(probe('くんばか'), 'kumbhaka-intro');
});
