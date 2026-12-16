import test from 'node:test';
import assert from 'node:assert/strict';
import { choiceFromPreviousQuestion } from '../src/services/conversationHistory';
import type { ConversationTurn } from '../src/services/conversationHistory';

const asked = (text: string): ConversationTurn[] => [
  { role: 'user', text: 'ストレス' },
  { role: 'teacher', text },
];
const QUESTION = '今の気持ちを少し話してみますか？それとも、呼吸や軽いヨガでリラックスする方法を試してみますか？';

test('直前の問いに出てきた言葉を短く返したら、選択として扱う', () => {
  assert.equal(choiceFromPreviousQuestion('ヨガ', asked(QUESTION)), 'ヨガ');
  assert.equal(choiceFromPreviousQuestion('呼吸', asked(QUESTION)), '呼吸');
  assert.equal(choiceFromPreviousQuestion(' ヨガ ', asked(QUESTION)), 'ヨガ');
});

test('問いに出てこない言葉でも、短い返事なら答えとして扱う', () => {
  // 2026-12-17: 実機で「呼吸を整えますか？それとも休みますか？」に「ヨガ」と答えられ、
  // 選択肢の言葉ではないため拾えずヨガの歴史が返っていた。
  const other = '少しお話ししながらゆっくり呼吸を整えるのはいかがですか？それとも、無理せず休む時間にしますか？';
  assert.equal(choiceFromPreviousQuestion('ヨガ', asked(other)), 'ヨガ');
  assert.equal(choiceFromPreviousQuestion('クンバカ', asked(QUESTION)), 'クンバカ');
});

test('返事そのものが説明を求めているなら、知識質問のまま', () => {
  assert.equal(choiceFromPreviousQuestion('ヨガとは', asked(QUESTION)), null);
  assert.equal(choiceFromPreviousQuestion('ムドラについて', asked(QUESTION)), null);
});

test('直前が問いかけでなければ、選択として扱わない', () => {
  assert.equal(choiceFromPreviousQuestion('ヨガ', asked('ヨガを続けていきましょう。')), null);
});

test('長い文や、こちらからの質問は、選択として扱わない', () => {
  assert.equal(choiceFromPreviousQuestion('ヨガをもっと詳しく知りたいのですが', asked(QUESTION)), null);
  assert.equal(choiceFromPreviousQuestion('ヨガとは？', asked(QUESTION)), null);
});

test('会話が無いときは何も起きない', () => {
  assert.equal(choiceFromPreviousQuestion('ヨガ', []), null);
});
