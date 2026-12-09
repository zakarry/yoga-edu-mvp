import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { getCatalogEntry, getPlannerPoses } from '../src/lib/poseCatalog';
import { getPoseById } from '../src/lib/poseLibrary';
import { buildAsanaCues } from '../src/lib/asanaCueBuilder';

const IDS = ['utkatasana', 'virabhadrasana-2', 'malasana'];

test('strong asanas are active, have their illustration, and stay out of gentle plans', () => {
  for (const id of IDS) {
    const e = getCatalogEntry(id)!;
    assert.equal(e.status, 'active', id);
    assert.ok(e.image && existsSync(`public${e.image}`), id);
    assert.equal(e.planner.gentleAllowed, false, id);
    assert.ok(!getPlannerPoses('asana', true).some(p => p.id === id), id);
  }
});

test('strong asanas show start, movement, breathing and caution rows', () => {
  for (const id of IDS) {
    const p = getPoseById(id)!;
    assert.ok(p.startPose && p.movement && p.breathing && p.caution, id);
    assert.match(p.movement + p.startPose, /床/, id);
  }
});

test('strong asana guides complete once, keep unique cue ids, and use breathing kana in speech', () => {
  for (const id of IDS) {
    const e = getCatalogEntry(id)!;
    const cues = buildAsanaCues(e, e.defaultDurationMin);
    assert.equal(new Set(cues.map(c => c.id)).size, cues.length, id);
    assert.equal(cues.filter(c => c.type === 'complete').length, 1, id);
    for (const c of cues.filter(c => c.type === 'voice' && !c.audioKey)) assert.doesNotMatch(c.speechText ?? '', /吐/, `${id}: ${c.speechText}`);
  }
});

test('Warrior II switches sides at the halfway point, the same way as the existing triangle pose', () => {
  const e = getCatalogEntry('virabhadrasana-2')!;
  assert.deepEqual(e.bilateral, { sides: ['right', 'left'], switchAtRemainingSec: (e.defaultDurationMin * 60) / 2 });
  const sw = buildAsanaCues(e, e.defaultDurationMin).find(c => c.displayText?.startsWith('反対側に変えましょう'));
  assert.equal(sw?.scheduledAtSec, (e.defaultDurationMin * 60) / 2);
});
