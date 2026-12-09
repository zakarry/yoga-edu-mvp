import test from 'node:test';
import assert from 'node:assert/strict';
import { SPORTS_YOGA_PAGES, SPORTS_BREATH_LINKS } from '../src/data/sportsYoga';
import { getCatalogEntry } from '../src/lib/poseCatalog';
import { getBreathworkEntry } from '../src/lib/breathworkCatalog';
import { getMeditationEntry } from '../src/lib/meditationCatalog';

test('every sports page links only to practices that exist and are active', () => {
  assert.equal(SPORTS_YOGA_PAGES.length, 10);
  assert.equal(new Set(SPORTS_YOGA_PAGES.map(p => p.id)).size, SPORTS_YOGA_PAGES.length);
  for (const l of Object.values(SPORTS_BREATH_LINKS)) assert.equal(getBreathworkEntry(l.practiceId)?.status, 'active', l.practiceId);
  for (const p of SPORTS_YOGA_PAGES) {
    assert.equal(p.poses.length, 3, p.id);
    for (const pose of p.poses) {
      const e = getCatalogEntry(pose.poseId);
      assert.equal(e?.status, 'active', `${p.id}: ${pose.poseId}`);
      assert.ok(e?.image, `${p.id}: ${pose.poseId} image`);
    }
    assert.equal(getMeditationEntry(p.meditationLink.practiceId)?.status, 'active', `${p.id}: meditation`);
    if (p.finishing) assert.equal(getBreathworkEntry(p.finishing.link.practiceId)?.status, 'active', `${p.id}: finishing`);
  }
});

test('sports pages make no cure or record promises', () => {
  const text = JSON.stringify(SPORTS_YOGA_PAGES);
  assert.doesNotMatch(text, /治る|治す|改善します|飛距離が伸び|タイムが縮/);
});
