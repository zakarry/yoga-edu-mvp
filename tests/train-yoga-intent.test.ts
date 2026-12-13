import test from 'node:test';
import assert from 'node:assert/strict';
import { isTrainYogaRequest, trainYogaContext, trainYogaReplyFor, SEATED_YOGA_REPLY, TRAIN_YOGA_ACTION, TRAIN_YOGA_REPLY } from '../src/services/trainYogaIntent';

test('AI先生は、乗り物の中での実践を求められたら電車yogaを案内する', () => {
  for (const t of ['電車でヨガしたい', '通勤中にできるヨガはありますか', '地下鉄の中でできること', '電車yogaをやりたい', '電車yoga', '移動中にできること？', 'バスの中でできるヨガ', '飛行機でできること']) assert.equal(trainYogaContext(t), 'transit', t);
  assert.equal(TRAIN_YOGA_ACTION.type, 'open_train_yoga');
  assert.equal(TRAIN_YOGA_ACTION.label, '電車yogaを始める');
});

test('会社の椅子や待ち時間など、座ったままの場面でも電車yogaを案内する', () => {
  for (const t of ['会社の椅子でできることは？', '職場でできるヨガはありますか', 'デスクで何かできますか', '待ち時間にできること', '座ったままできるヨガ', '仕事の合間にやりたい']) assert.equal(trainYogaContext(t), 'seated', t);
  assert.equal(trainYogaReplyFor('seated'), SEATED_YOGA_REPLY);
  assert.equal(trainYogaReplyFor('transit'), TRAIN_YOGA_REPLY);
  assert.match(SEATED_YOGA_REPLY, /会社や待ち時間でもそのまま行えます/);
});

test('場所の言葉があっても、気持ちの話やふつうの相談は電車yogaの案内に切り替えない', () => {
  for (const t of ['会社で嫌なことがあった', '通勤がつらい', '電車が遅れて疲れた', '職場の人間関係に悩んでいます', '肩が重い', '寝る前にゆるめたい', '呼吸だけ5分', '今日のヨガを始める', 'バスタオルを使うポーズ', '椅子のポーズとは']) assert.equal(isTrainYogaRequest(t), false, t);
});

test('痛みや体調の言葉があるとき、安全確認の途中のときは、電車yogaの案内に切り替えない', () => {
  for (const t of ['電車で腰が痛い', '通勤中にめまいがする', '妊娠中だけど電車でヨガしたい', '高血圧でも電車でできますか', '会社の椅子で腰が痛いときにできること']) assert.equal(isTrainYogaRequest(t), false, t);
  assert.equal(isTrainYogaRequest('電車でヨガしたい', true), false);
});

test('電車yogaの案内文は、立ったままの運動を勧めず、効果を言わない', () => {
  assert.match(TRAIN_YOGA_REPLY, /座ったまま/);
  assert.match(TRAIN_YOGA_REPLY, /立っているときは、手すりやつり革を持ち、足裏の感覚を確かめるだけ/);
  for (const reply of [TRAIN_YOGA_REPLY, SEATED_YOGA_REPLY]) assert.doesNotMatch(reply, /効く|治|改善|ストレッチ|解消|リラックス|落ち着/);
});
