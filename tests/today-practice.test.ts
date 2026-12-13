import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { buildTodaySteps, buildSeatedSteps, todayMudraId, buildSukshmaCues, pickTodayAsana, TODAY_NEXT_TEXT } from '../src/lib/todayPractice';
import { getMudra } from '../src/data/mudras';
import { getCatalogEntry } from '../src/lib/poseCatalog';

test('今日の実践は『ハタ・ヨーガ・プラディーピカー』の順：微細な運動 → アーサナ → 完全呼吸 → Box Breathing → 数息観', () => {
  const steps = buildTodaySteps('tadasana');
  assert.deepEqual(steps.map((s) => s.kind), ['sukshma', 'asana', 'breath', 'breath', 'meditation']);
  assert.deepEqual(steps.slice(2).map((s) => s.id), ['complete-yoga-breathing', 'box-breathing', 'susokukan-5min']);
  for (const s of steps.slice(1)) {
    assert.ok(s.nextAudioKey && TODAY_NEXT_TEXT[s.nextAudioKey], s.id);
    assert.ok(existsSync(`public/voice/${s.nextAudioKey}.mp3`), s.nextAudioKey);
  }
});

test('微細な運動の案内はすべて録音で流れる', () => {
  for (const c of buildSukshmaCues().filter((c) => c.type === 'voice')) {
    assert.ok(c.audioKey && existsSync(`public/voice/${c.audioKey}.mp3`), c.audioKey);
    assert.doesNotMatch(c.speechText ?? '', /吐/);
  }
});

test('アーサナは診断のおすすめがアーサナならそれ、ちがえば伸ばしどころから選ぶ', () => {
  assert.equal(pickTodayAsana({ type: 'asana', poseId: 'trikonasana' }, 'mind'), 'trikonasana');
  assert.equal(pickTodayAsana({ type: 'pranayama', poseId: 'brahmari' }, 'breath'), 'setu-bandhasana');
  assert.equal(pickTodayAsana(null, 'mind'), 'balasana');
  assert.equal(pickTodayAsana(null, undefined), 'tadasana');
  for (const key of ['body', 'mind', 'breath', 'understanding', 'practice']) assert.equal(getCatalogEntry(pickTodayAsana(null, key))?.status, 'active', key);
});

test('本人の答えがおすすめに生きる：「またやりたい」を優先し、「これは好みではない」は出さない', async () => {
  const { pickTodayAsanaWithReason, applyAsanaAnswer } = await import('../src/lib/todayPractice');
  const none: { liked: string[]; disliked: string[] } = { liked: [], disliked: [] };
  assert.deepEqual(pickTodayAsanaWithReason(null, 'breath', none), { id: 'setu-bandhasana', why: 'focus' });
  // これは好みではない → 同じ伸ばしどころの次の候補に変わる
  let taste = applyAsanaAnswer(none, 'setu-bandhasana', 'not_for_me');
  assert.deepEqual(pickTodayAsanaWithReason(null, 'breath', taste), { id: 'bhujangasana', why: 'changed' });
  // またやりたい → 次回もそのアーサナ
  taste = applyAsanaAnswer(taste, 'vrksasana', 'again');
  assert.deepEqual(pickTodayAsanaWithReason(null, 'breath', taste), { id: 'vrksasana', why: 'again' });
  // 同じアーサナへの新しい答えが古い答えを置き換える
  taste = applyAsanaAnswer(taste, 'vrksasana', 'not_for_me');
  assert.deepEqual(taste, { liked: [], disliked: ['vrksasana', 'setu-bandhasana'] });
  assert.equal(pickTodayAsanaWithReason(null, 'practice', taste).id, 'malasana');
  // 答えがなければ今までどおり（とばす・答えないは何も変えない）
  assert.equal(pickTodayAsanaWithReason({ type: 'asana', poseId: 'trikonasana' }, 'mind').id, 'trikonasana');
  // 候補を全部「好みではない」にしても、必ず有効なアーサナを返す
  const all = { liked: [], disliked: ['tadasana', 'vajrasana', 'uttanasana'] };
  assert.equal(getCatalogEntry(pickTodayAsanaWithReason(null, 'understanding', all).id)?.status, 'active');
});

test('時間の表示は、案内が実際にかかる長さに合わせる（立ち木のポーズは約2分半）', async () => {
  const { asanaActualSec, asanaMinutesLabel } = await import('../src/lib/todayPractice');
  const { getActivePoses } = await import('../src/lib/poseCatalog');
  const { buildAsanaCues } = await import('../src/lib/asanaCueBuilder');
  const { readFileSync } = await import('node:fs');
  // Length of a PCM .wav recording from its own header (no outside tool needed).
  const seconds = (key: string) => {
    const b = readFileSync(`public/voice/${key}.wav`);
    assert.equal(b.toString('ascii', 0, 4), 'RIFF', key);
    let at = 12;
    let byteRate = 0;
    while (at + 8 <= b.length) {
      const id = b.toString('ascii', at, at + 4);
      const size = b.readUInt32LE(at + 4);
      if (id === 'fmt ') byteRate = b.readUInt32LE(at + 16);
      if (id === 'data') return Math.min(size, b.length - at - 8) / byteRate;
      at += 8 + size + (size % 2);
    }
    throw new Error(`no data chunk: ${key}`);
  };
  for (const pose of getActivePoses().filter((p) => p.type === 'asana')) {
    const cues = buildAsanaCues(pose, pose.defaultDurationMin);
    const timed = cues.some((c) => typeof (c as { scheduledAtSec?: number }).scheduledAtSec === 'number');
    if (timed) {
      // Lines are placed on a clock inside the catalog's minutes: the label is the catalog's.
      assert.equal(asanaActualSec(pose.id), pose.defaultDurationMin * 60, pose.id);
    } else {
      // Lines and holds play one after another: the real length is their sum.
      const real = cues.reduce((sum, c) => sum + (c.type === 'silence' ? c.durationSec ?? 0 : c.type === 'voice' && c.audioKey ? seconds(c.audioKey) : 0), 0);
      assert.ok(Math.abs(asanaActualSec(pose.id) - real) <= 5, `${pose.id}: shown ${asanaActualSec(pose.id)}s, real ${Math.round(real)}s`);
    }
  }
  assert.equal(asanaMinutesLabel('vrksasana'), '約2分半');
  assert.equal(asanaMinutesLabel('tadasana'), '1分');
  assert.equal(buildTodaySteps('vrksasana')[1].minutesLabel, '約2分半');
});

test('電車yogaは座ったままの3つ（完全呼吸 → Box Breathing → 数息観）で、手の形はBox Breathingがチン、瞑想がディヤーナ', () => {
  const steps = buildSeatedSteps('tadasana');
  assert.deepEqual(steps.map((s) => s.id), ['complete-yoga-breathing', 'box-breathing', 'susokukan-5min']);
  // 完全呼吸は体に手を添える案内があるので、ムドラは紹介しない。
  assert.deepEqual(steps.map((s) => todayMudraId(s)), [null, 'chin', 'dhyana']);
  assert.deepEqual(buildTodaySteps('tadasana').slice(0, 2).map((s) => todayMudraId(s)), [null, null]);
  for (const id of ['chin', 'dhyana']) assert.ok(getMudra(id) && existsSync(`public${getMudra(id)!.image}`), id);
});
