import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { getBreathworkEntry, getActiveBreathwork, getPlannerBreathwork } from '../src/lib/breathworkCatalog';
import { buildBreathworkCues } from '../src/lib/breathworkCueBuilder';
import { getPoseById } from '../src/lib/poseLibrary';

const entry = () => getBreathworkEntry('kumbhaka-intro')!;

test('kumbhaka-intro is listed as an active practice but excluded from gentle plans', () => {
  assert.ok(getActiveBreathwork().some(e => e.id === 'kumbhaka-intro'));
  assert.ok(!getPlannerBreathwork(true).some(e => e.id === 'kumbhaka-intro'));
  assert.equal(entry().safety.gentleAllowed, false);
});

test('kumbhaka-intro keeps the 4-4-8 pattern: holds are not consumed by guidance', () => {
  const e = entry();
  assert.deepEqual(e.pattern, { inhaleSec: 4, holdAfterInhaleSec: 4, exhaleSec: 8, holdAfterExhaleSec: 0, rounds: 4 });
  const cues = buildBreathworkCues(e);
  const silences = cues.filter(c => c.type === 'silence').map(c => c.durationSec);
  assert.deepEqual(silences, Array.from({ length: 4 }, () => [4, 4, 8]).flat());
  assert.equal(cues.filter(c => c.type === 'complete').length, 1);
  assert.equal(cues[cues.length - 1].type, 'complete');
  assert.equal(new Set(cues.map(c => c.id)).size, cues.length);
});

test('kumbhaka-intro speech uses explicit breathing kana and only existing recorded audio', () => {
  for (const c of buildBreathworkCues(entry()).filter(c => c.type === 'voice')) {
    assert.ok(c.displayText && c.speechText);
    assert.doesNotMatch(c.speechText!, /吐きます|吐いて|吐く/);
    if (c.audioKey) assert.ok(existsSync(`public/voice/${c.audioKey}.mp3`) || existsSync(`public/voice/${c.audioKey}.wav`), c.audioKey);
  }
});

test('kumbhaka-intro shows its safety guidance in the 注意 row and states the bandha as awareness, not force', () => {
  const caution = getPoseById('kumbhaka-intro')?.caution ?? '';
  assert.match(caution, /過呼吸/);
  assert.match(caution, /めまい/);
  assert.match(caution, /水の中/);
  assert.match(caution, /医師に相談/);
  assert.match(caution, /力いっぱい締めず/);
  assert.match(entry().instructions.intro[1], /軽く意識/);
  assert.equal(entry().knowledge.verified, false);
});

test('every active breathwork entry shows 注意 text, and the existing ones stop on dizziness', () => {
  for (const bw of getActiveBreathwork()) {
    const caution = getPoseById(bw.id)?.caution ?? '';
    assert.ok(caution.length > 0, bw.id);
    assert.match(caution, /めまい/, bw.id);
  }
  assert.match(getPoseById('box-breathing')?.caution ?? '', /過呼吸/);
});
