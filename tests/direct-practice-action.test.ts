import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickDirectPractice, formatPracticeDuration } from '../src/lib/directPracticePick';
import { getMeditationEntry } from '../src/lib/meditationCatalog';
import { getBreathworkEntry } from '../src/lib/breathworkCatalog';

test('「瞑想だけ5分」は5分の瞑想を直接始める', () => {
  const r = pickDirectPractice('dhyana', 5);
  assert.ok(r, 'ボタンが作られる');
  assert.equal(r.action.type, 'start_meditation');
  assert.equal(r.action.targetId, 'susokukan-5min', '同じ長さなら数息観から');
  assert.equal(getMeditationEntry(r.action.targetId)?.durationSec, 300);
});

test('「呼吸だけ5分」は呼吸法を直接始める', () => {
  const r = pickDirectPractice('pranayama', 5);
  assert.ok(r);
  assert.equal(r.action.type, 'start_breathwork');
  assert.equal(r.action.targetId, 'complete-yoga-breathing');
});

test('長さに合わせて選ぶ', () => {
  assert.equal(pickDirectPractice('dhyana', 10)?.action.targetId, 'yoga-nidra-10min');
  assert.equal(pickDirectPractice('dhyana', 1)?.action.targetId, 'mindfulness-1min');
  assert.equal(pickDirectPractice('pranayama', 2)?.action.targetId, 'box-breathing');
});

test('長さを言われなければ5分として選ぶ', () => {
  assert.equal(pickDirectPractice('dhyana', undefined)?.action.targetId, 'susokukan-5min');
});

test('アーサナと種類なしは直接始めない（今日のプログラムへ）', () => {
  assert.equal(pickDirectPractice('asana', 10), null);
  assert.equal(pickDirectPractice(undefined, 10), null);
});

test('選ばれるのは公開中（active）の実践だけ', () => {
  for (const min of [1, 2, 3, 5, 10, 20]) {
    const b = pickDirectPractice('pranayama', min);
    assert.equal(getBreathworkEntry(b!.action.targetId)?.status, 'active', `${min}分`);
    assert.notEqual(b!.action.targetId, 'test-breathwork');
  }
});

test('ボタンと案内文は実際の長さを言う（5分と偽らない）', () => {
  const r = pickDirectPractice('pranayama', 5)!;
  assert.match(r.note!, /3分/, '3分の呼吸法なら3分と言う');
  assert.doesNotMatch(r.note!, /5分/);
  assert.equal(r.action.label, '完全なヨガ呼吸を始める');
});

test('端数のある長さは「3分30秒」と書く', () => {
  assert.equal(formatPracticeDuration(300), '5分');
  assert.equal(formatPracticeDuration(210), '3分30秒');
  assert.equal(formatPracticeDuration(60), '1分');
});

// --- ログイン中（LLMの会話エンジン）側 ---
// 2026-12-17: 実践の名前が文中に無いとボタンが付かず、「瞑想だけ5分」で
// 返事はできても行き先が無かった。未ログインと同じ判定を使う。
import { pickDirectPracticeFromMessage, parsePracticeMinutes, parsePracticeType } from '../src/lib/directPracticePick';
import { readFileSync } from 'node:fs';

test('言葉から長さと種類を読む', () => {
  assert.equal(parsePracticeMinutes('瞑想だけ5分'), 5);
  assert.equal(parsePracticeMinutes('短くしたい'), 5);
  assert.equal(parsePracticeMinutes('肩が重い'), null);
  assert.equal(parsePracticeType('瞑想だけ5分'), 'dhyana');
  assert.equal(parsePracticeType('呼吸だけ5分'), 'pranayama');
  assert.equal(parsePracticeType('肩が重い'), null);
});

test('名前が無くても、長さと種類から実践が決まる', () => {
  assert.equal(pickDirectPracticeFromMessage('瞑想だけ5分')?.action.targetId, 'susokukan-5min');
  assert.equal(pickDirectPracticeFromMessage('呼吸だけ5分')?.action.targetId, 'complete-yoga-breathing');
  assert.equal(pickDirectPracticeFromMessage('10分の瞑想がしたい')?.action.targetId, 'yoga-nidra-10min');
});

test('種類が分からなければ何も始めない', () => {
  assert.equal(pickDirectPracticeFromMessage('肩が重い'), null);
  assert.equal(pickDirectPracticeFromMessage('5分だけ'), null);
});

test('前のやりとりで言った長さを引き継ぐ', () => {
  assert.equal(pickDirectPracticeFromMessage('瞑想にする', { requestedMinutes: 10 })?.action.targetId, 'yoga-nidra-10min');
});

test('会話エンジンがこの判定を使い、解説のときはボタンを付けない', () => {
  const src = readFileSync('src/services/conversationEngine.ts', 'utf8');
  assert.match(src, /pickDirectPracticeFromMessage\(userMessage, prevContext\)/);
  assert.match(src, /intent === 'practice_request'/, '実践を求められたときだけ付ける');
  assert.match(src, /action: metadata\?\.action \?\? trainAction \?\? requested\?\.action/, '名前で決まる実践を優先する');
});
