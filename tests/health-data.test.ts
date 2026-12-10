import test from 'node:test';
import assert from 'node:assert/strict';
import { toStorableDiagnosisInput } from '../src/lib/healthData';

const base = { ageRange: '40代', gender: '女性', residentArea: '東京', preferredArea: '東京', yogaExperience: '継続中', exerciseHabit: '週2-3回', onlineAvailable: '可能', goals: ['リラックス', '腰痛改善', '睡眠改善'], bodyConditions: ['腰痛', '冷え'], preferredStyles: [], participationModes: [], preferredLanguage: '日本語', japaneseAnxiety: 'ない', wantsForeignFriendly: 'どちらでもよい' };

test('健康情報の同意がないときは、体の状態と病名を含む目的を保存しない', () => {
  const { storable, containsHealthData } = toStorableDiagnosisInput(base, false);
  assert.deepEqual(storable.bodyConditions, []);
  assert.deepEqual(storable.goals, ['リラックス']);
  assert.equal(containsHealthData, false);
  assert.equal(storable.yogaExperience, '継続中');
});

test('健康情報の同意があるときは、そのまま保存し健康情報を含むと記録する', () => {
  const { storable, containsHealthData } = toStorableDiagnosisInput(base, true);
  assert.deepEqual(storable, base);
  assert.equal(containsHealthData, true);
});
