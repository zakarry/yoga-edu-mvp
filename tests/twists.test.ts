import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { getCatalogEntry, getPlannerPoses } from '../src/lib/poseCatalog';
import { getPoseById } from '../src/lib/poseLibrary';
import { buildAsanaCues } from '../src/lib/asanaCueBuilder';
import { SPORTS_YOGA_PAGES as SPORTS_YOGA } from '../src/data/sportsYoga';

const IDS = ['parivrtta-utkatasana', 'ardha-matsyendrasana', 'jathara-parivartanasana'];

test('ねじりの3つは有効で、イラストがあり、やさしいプランには入らない', () => {
  for (const id of IDS) {
    const e = getCatalogEntry(id)!;
    assert.equal(e.status, 'active', id);
    assert.ok(e.image && existsSync(`public${e.image}`), `${id}: イラスト ${e.image}`);
    assert.equal(e.planner.gentleAllowed, false, id);
    assert.ok(!getPlannerPoses('asana', true).some(p => p.id === id), id);
  }
});

test('ねじりの3つは、始め方・動き・呼吸・注意の欄がそろい、音声では「吐」を使わない', () => {
  for (const id of IDS) {
    const p = getPoseById(id)!;
    assert.ok(p.startPose && p.movement && p.breathing && p.caution, id);
    const e = getCatalogEntry(id)!;
    const cues = buildAsanaCues(e, e.defaultDurationMin);
    assert.equal(new Set(cues.map(c => c.id)).size, cues.length, id);
    assert.equal(cues.filter(c => c.type === 'complete').length, 1, id);
    for (const c of cues.filter(c => c.type === 'voice' && !c.audioKey)) assert.doesNotMatch(c.speechText ?? '', /吐/, `${id}: ${c.speechText}`);
  }
});

test('ねじりの3つは左右を同じ時間行い、左の案内は切り替えの後に全部流れる', () => {
  for (const id of IDS) {
    const e = getCatalogEntry(id)!;
    const half = (e.defaultDurationMin * 60) / 2;
    assert.deepEqual(e.bilateral, { sides: ['right', 'left'], switchAtRemainingSec: half }, id);
    const cues = buildAsanaCues(e, e.defaultDurationMin);
    const sw = cues.find(c => c.displayText?.startsWith('反対側に変えましょう'));
    assert.equal(sw?.scheduledAtSec, half, id);
    const texts = cues.map(c => c.displayText);
    for (const c of [...e.voiceGuide.firstRound, ...(e.voiceGuide.secondRound ?? [])]) assert.ok(texts.includes(c.text), `${id}: ${c.text}`);
    for (const c of cues) if ((e.voiceGuide.secondRound ?? []).some(r => r.text === c.displayText)) assert.ok((c.scheduledAtSec ?? Infinity) <= half, `${id}: ${c.displayText}`);
    assert.ok(texts.some(t => t?.includes('左へ')), `${id}: 左側の案内`);
  }
});

test('ゴルフのページは、ラウンド前に立ったねじり、ラウンド後に座ったねじりと仰向けのねじりを入れる', () => {
  const golf = SPORTS_YOGA.find(s => s.id === 'golf')!;
  const ids = golf.poses.map(p => p.poseId);
  for (const id of IDS) assert.ok(ids.includes(id), id);
  assert.ok(ids.indexOf('parivrtta-utkatasana') < ids.indexOf('ardha-matsyendrasana'));
  assert.ok(ids.indexOf('ardha-matsyendrasana') < ids.indexOf('jathara-parivartanasana'));
  const catcow = golf.poses.find(p => p.poseId === 'catcow')!;
  assert.doesNotMatch(catcow.cue, /ひねる背中の動き/);
});

test('仰向けのねじりは、両膝を曲げる形と片脚を伸ばす形の2つのイラストを持つ', () => {
  const e = getCatalogEntry('jathara-parivartanasana')!;
  assert.equal(e.stages?.length, 2);
  for (const s of e.stages!) assert.ok(existsSync(`public${s.image}`), s.image);
});

test('すべてのアーサナの案内の文が、録音ファイルで流れる（読み上げ機能に頼らない）', async () => {
  const { POSE_CATALOG } = await import('../src/lib/poseCatalog');
  const { phraseToAudioKey } = await import('../src/lib/voiceGuide');
  const ids = POSE_CATALOG.filter((p) => p.type === 'asana' && p.status === 'active').map((p) => p.id);
  for (const id of ids) {
    const e = POSE_CATALOG.find((p) => p.id === id)!;
    for (const c of buildAsanaCues(e, e.defaultDurationMin)) {
      if (c.type !== 'voice') continue;
      const key = c.audioKey ?? phraseToAudioKey(c.speechText ?? c.displayText ?? '');
      assert.ok(key, `${id}: 録音がない「${c.displayText}」`);
      assert.ok(existsSync(`public/voice/${key}.${key!.startsWith('voice-tree-v2-') ? 'wav' : 'mp3'}`), `${id}: ${key}`);
    }
  }
});
