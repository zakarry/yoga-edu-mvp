import test from 'node:test';
import assert from 'node:assert/strict';
import { isTrainYogaRequest, TRAIN_YOGA_ACTION, TRAIN_YOGA_REPLY } from '../src/services/trainYogaIntent';

test('AI先生は、電車・通勤の中での実践を求められたら電車yogaを案内する', () => {
  for (const t of ['電車でヨガしたい', '通勤中にできるヨガはありますか', '地下鉄の中でできること', '電車yogaをやりたい', '移動中にできること', 'バスの中でできるヨガ', '飛行機でできること']) assert.equal(isTrainYogaRequest(t), true, t);
  for (const t of ['肩が重い', '寝る前にゆるめたい', '呼吸だけ5分', '今日のヨガを始める', 'バスタオルを使うポーズ']) assert.equal(isTrainYogaRequest(t), false, t);
  assert.equal(TRAIN_YOGA_ACTION.type, 'open_train_yoga');
  assert.equal(TRAIN_YOGA_ACTION.label, '電車yogaを始める');
});

test('痛みや体調の言葉があるとき、安全確認の途中のときは、電車yogaの案内に切り替えない', () => {
  for (const t of ['電車で腰が痛い', '通勤中にめまいがする', '妊娠中だけど電車でヨガしたい', '高血圧でも電車でできますか']) assert.equal(isTrainYogaRequest(t), false, t);
  assert.equal(isTrainYogaRequest('電車でヨガしたい', true), false);
});

test('電車yogaの案内文は、立ったままの運動を勧めず、効果を言わない', () => {
  assert.match(TRAIN_YOGA_REPLY, /座ったまま/);
  assert.match(TRAIN_YOGA_REPLY, /立っているときは、手すりやつり革を持ち、足裏の感覚を確かめるだけ/);
  assert.doesNotMatch(TRAIN_YOGA_REPLY, /効く|治|改善|ストレッチ|解消/);
});
