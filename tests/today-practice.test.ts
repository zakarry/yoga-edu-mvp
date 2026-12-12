import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { buildTodaySteps, buildSukshmaCues, pickTodayAsana, TODAY_NEXT_TEXT } from '../src/lib/todayPractice';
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

test('本人の答えがおすすめに生きる：「またやりたい」を優先し、「別のものがいい」は出さない', async () => {
  const { pickTodayAsanaWithReason, applyAsanaAnswer } = await import('../src/lib/todayPractice');
  const none: { liked: string[]; disliked: string[] } = { liked: [], disliked: [] };
  assert.deepEqual(pickTodayAsanaWithReason(null, 'breath', none), { id: 'setu-bandhasana', why: 'focus' });
  // 別のものがいい → 同じ伸ばしどころの次の候補に変わる
  let taste = applyAsanaAnswer(none, 'setu-bandhasana', 'other');
  assert.deepEqual(pickTodayAsanaWithReason(null, 'breath', taste), { id: 'bhujangasana', why: 'changed' });
  // またやりたい → 次回もそのアーサナ
  taste = applyAsanaAnswer(taste, 'vrksasana', 'again');
  assert.deepEqual(pickTodayAsanaWithReason(null, 'breath', taste), { id: 'vrksasana', why: 'again' });
  // 同じアーサナへの新しい答えが古い答えを置き換える
  taste = applyAsanaAnswer(taste, 'vrksasana', 'other');
  assert.deepEqual(taste, { liked: [], disliked: ['vrksasana', 'setu-bandhasana'] });
  assert.equal(pickTodayAsanaWithReason(null, 'practice', taste).id, 'malasana');
  // 答えがなければ今までどおり（とばす・答えないは何も変えない）
  assert.equal(pickTodayAsanaWithReason({ type: 'asana', poseId: 'trikonasana' }, 'mind').id, 'trikonasana');
  // 候補を全部「別のもの」にしても、必ず有効なアーサナを返す
  const all = { liked: [], disliked: ['tadasana', 'vajrasana', 'uttanasana'] };
  assert.equal(getCatalogEntry(pickTodayAsanaWithReason(null, 'understanding', all).id)?.status, 'active');
});
