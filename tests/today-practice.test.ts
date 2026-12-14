import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { buildTodaySteps, buildSeatedSteps, buildSituationSteps, situationMudraId, sukshmaImageForCue, SUKSHMA_IMAGES, todayMudraId, buildSukshmaCues, pickTodayAsana, SEATED_MEDITATIONS, SITUATION_PROGRAMS, TODAY_NEXT_TEXT } from '../src/lib/todayPractice';
import { getMeditationEntry } from '../src/lib/meditationCatalog';
import { buildMeditationCues } from '../src/lib/meditationCueBuilder';
import { TRAIN_TOE_COURSE, TRAIN_TOE_TOTAL_SEC } from '../src/data/toeYoga';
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

test('電車yogaは座ったままの4つ（足指yoga → 完全呼吸 → Box Breathing → 瞑想）で、瞑想は数息観かマインドフルネス瞑想を選べる', () => {
  const steps = buildSeatedSteps('tadasana');
  assert.deepEqual(steps.map((s) => s.id), ['toe-train', 'complete-yoga-breathing', 'box-breathing', 'susokukan-5min']);
  // 完全呼吸は体に手を添える案内があるので、ムドラは紹介しない。
  assert.deepEqual(steps.map((s) => todayMudraId(s)), [null, null, 'chin', 'dhyana']);
  assert.deepEqual(buildTodaySteps('tadasana').slice(0, 2).map((s) => todayMudraId(s)), [null, null]);
  for (const id of ['chin', 'dhyana']) assert.ok(getMudra(id) && existsSync(`public${getMudra(id)!.image}`), id);

  assert.deepEqual(SEATED_MEDITATIONS.map((m) => m.id), ['susokukan-5min', 'mindfulness-5min']);
  const mindful = buildSeatedSteps('tadasana', 'mindfulness-5min').at(-1)!;
  assert.equal(mindful.id, 'mindfulness-5min');
  assert.equal(todayMudraId(mindful), 'dhyana');
  // 「最後は、数息観の瞑想です。」は数息観用の録音なので、マインドフルネス瞑想の前には流さない。
  assert.equal(mindful.nextAudioKey, undefined);
  const entry = getMeditationEntry('mindfulness-5min')!;
  for (const c of buildMeditationCues(entry).filter((c) => c.type === 'voice')) assert.ok(c.audioKey && existsSync(`public/voice/${c.audioKey}.mp3`), c.audioKey);
});

test('足指yogaの電車コースは4つで合計60秒、図があり、根拠の位置づけを持つ', () => {
  assert.equal(TRAIN_TOE_COURSE.parts.length, 4);
  assert.equal(TRAIN_TOE_TOTAL_SEC, 60);
  for (const p of TRAIN_TOE_COURSE.parts) assert.ok(p.title && p.how && p.practiceId, p.title);
  assert.match(TRAIN_TOE_COURSE.basis, /検証した試験は、本資料の根拠に含まれない/);
  assert.match(TRAIN_TOE_COURSE.standing, /手すり/);
});

test('the situation programs keep the breath-then-meditation order and their own hand positions', () => {
  // 大事な本番前（楽屋など）: 呼吸2つ → 瞑想。
  const stage = buildSituationSteps('stage');
  assert.deepEqual(stage.map((s) => s.id), ['anuloma-viloma', 'brahmari', 'susokukan-5min']);
  assert.equal(situationMudraId(stage[0]), 'nasagra');
  assert.equal(situationMudraId(stage[1]), 'shanmukhi');
  assert.equal(situationMudraId(stage[2]), 'dhyana');

  const stageMindful = buildSituationSteps('stage', 'mindfulness-5min');
  assert.equal(stageMindful[2].id, 'mindfulness-5min');
  // 「最後は、数息観の瞑想です。」の録音は数息観だけのもの。
  assert.equal(stageMindful[2].nextAudioKey, undefined);

  // 静かな場所: 音声の部品を使わない種類だけ。顔や鼻に手をやる手形は出さない。
  const quiet = buildSituationSteps('quiet');
  assert.deepEqual(quiet.map((s) => s.kind), ['quiet-box', 'quiet-susokukan']);
  assert.equal(situationMudraId(quiet[0]), 'chin');
  assert.equal(situationMudraId(quiet[1]), 'jnana');
  for (const step of quiet) {
    assert.notEqual(situationMudraId(step), 'nasagra');
    assert.notEqual(situationMudraId(step), 'shanmukhi');
  }

  assert.deepEqual(SITUATION_PROGRAMS.map((p) => p.id), ['stage', 'quiet']);
});

test('each sukshma line has its own figure, shown through the silence after it', () => {
  assert.equal(SUKSHMA_IMAGES.length, 5);
  for (const p of SUKSHMA_IMAGES) assert.ok(existsSync('public' + p), `${p} がない`);
  // 始まりの案内では、まだ図を出さない。
  assert.equal(sukshmaImageForCue('sukshma-start'), null);
  assert.equal(sukshmaImageForCue('sukshma-gap-0'), null);
  // 案内と、そのあとの無音は同じ図。
  for (let i = 1; i <= 5; i += 1) {
    assert.equal(sukshmaImageForCue(`sukshma-${i}`), SUKSHMA_IMAGES[i - 1]);
    assert.equal(sukshmaImageForCue(`sukshma-gap-${i}`), SUKSHMA_IMAGES[i - 1]);
  }
  // 終わりの言葉では、最後の図のまま。
  assert.equal(sukshmaImageForCue('sukshma-end'), SUKSHMA_IMAGES[4]);
  assert.equal(sukshmaImageForCue(null), null);
  assert.equal(sukshmaImageForCue('sukshma-6'), null);
});
