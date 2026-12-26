import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canUse, type ApprovalRecord, type UsePurpose } from '../src/lib/breathingApproval';
import { assetIdsInLevel } from '../src/lib/breathingLearningLevels';

const USES: UsePurpose[] = ['public', 'member', 'practice', 'exam', 'ai'];
const full = (id: string, over: Partial<ApprovalRecord> = {}) => new Map([[id, {
  id, approved: USES, contentChecked: true, rightsChecked: true, evidence: ['架空の資料'], checkedBy: '架空の確認者', checkedOn: '2026-12-26', ...over,
}]]);

test('L0に入っていても、承認の記録が無ければどの用途でも使わない', () => {
  for (const id of assetIdsInLevel(0)) for (const u of USES) assert.equal(canUse(id, u).ok, false, `${id} ${u}`);
});

test('全部そろったときだけ使える', () => {
  for (const u of USES) assert.deepEqual(canUse('K001', u, full('K001')), { ok: true }, u);
});

test('内容・権利・確認者・日付のどれが欠けても使わない', () => {
  for (const over of [{ contentChecked: false }, { rightsChecked: false }, { checkedBy: ' ' }, { checkedOn: '' }, { approved: [] }]) {
    for (const u of USES) assert.equal(canUse('K001', u, full('K001', over)).ok, false, JSON.stringify(over));
  }
});

test('正解が公開済みの問題と、根拠の無いものは、正式試験に使わない', () => {
  assert.equal(canUse('BM-CH17-A007', 'exam', full('BM-CH17-A007', { answerPublished: true })).ok, false);
  assert.equal(canUse('BM-CH17-A007', 'practice', full('BM-CH17-A007', { answerPublished: true })).ok, true);
  assert.equal(canUse('K001', 'exam', full('K001', { evidence: [] })).ok, false);
});

test('一般公開の範囲に無いもの、一覧に無いものは公開しない', () => {
  assert.equal(canUse('C005', 'public', full('C005')).ok, false);
  assert.equal(canUse('K999', 'public', full('K999')).ok, false);
  assert.equal(canUse('K001', 'public', new Map([['K001', { ...full('K002').get('K002')! }]])).ok, false);
});
