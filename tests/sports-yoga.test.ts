import test from 'node:test';
import assert from 'node:assert/strict';
import { SPORTS_YOGA_PAGES, SPORTS_BREATH_LINKS, SPORTS_YOGA_SOURCES } from '../src/data/sportsYoga';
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

test('出典は媒体名つきのhttpsリンクで、転送されるホストを使わない', () => {
  const all: Array<{ label: string; href: string }> = [];
  for (const p of SPORTS_YOGA_PAGES) {
    if (p.voice) all.push({ label: p.voice.sourceLabel, href: p.voice.sourceHref });
    if (p.field) all.push(...p.field.sources);
  }
  all.push(...SPORTS_YOGA_SOURCES);
  assert.ok(all.length >= 15);
  for (const s of all) {
    assert.match(s.href, /^https:\/\//, s.href);
    assert.ok(s.label.trim().length > 0, s.href);
    // リンクが死んでも出典として成立するよう、記事名か日付をラベルに持たせる。
    // Arsenal.com と LPGA.com はページにどちらの記載もないため、この2件だけ対象外（2026-12-13 確認）。
    const noMetaOnPage = /arsenal\.com|lpga\.com/.test(s.href);
    if (!noMetaOnPage) assert.ok(/[「『]|\d{4}/.test(s.label), `出典に記事名か日付がない: ${s.label}`);
  }
  // 旧ホストは pmc.ncbi.nlm.nih.gov へ302転送されるため使わない。
  for (const s of all) assert.doesNotMatch(s.href, /www\.ncbi\.nlm\.nih\.gov\/pmc\//, s.href);
});
