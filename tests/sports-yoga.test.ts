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
    assert.ok(p.poses.length >= 3, p.id); // ゴルフはラウンド前・後で6つ（2026-12-11 owner 承認）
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

test('「〇〇について教えて」は話題の質問として扱い、体の不安の質問だけ安全な一般説明へ回す', async () => {
  const { classifyIntent } = await import('../src/services/safetyAndIntent');
  for (const q of ['ゴルフについて教えて', 'サッカーについて教えて', '太陽礼拝について教えてください', '腹式呼吸について知りたい']) {
    assert.equal(classifyIntent(q), 'knowledge_question', q);
  }
  for (const q of ['腰痛について教えて', '肩の痛みについて知りたい', '膝が気になる人について教えて', '腰痛の人に向いているヨガ']) {
    assert.equal(classifyIntent(q), 'safety_general_information', q);
  }
});
