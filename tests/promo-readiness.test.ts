import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { events } from '../src/data.ts';
import { isDemoDirectoryItem } from '../src/lib/directoryVisibility.ts';
import { isInAppBrowser } from '../src/lib/inAppBrowser.ts';

test('設定の名前を、利用者の画面に出さない', () => {
  const map = readFileSync('src/components/MapView.tsx', 'utf8');
  assert.ok(!map.includes('APIキー未設定'));
  assert.ok(!map.includes('を設定すると'));
});

test('前に保存した見本は、見本に項目を足した後も見本と分かる。実在の掲載は残す', () => {
  const { isDemo: _d, startTime: _s, endTime: _e, place: _p, price: _pr, capacity: _c, applyUrl: _a, organizer: _o, speakers: _sp, ...saved } = events[0] as any;
  assert.equal(isDemoDirectoryItem(saved), true);
  // DBから読んだ形：無い項目は undefined で入る。
  assert.equal(isDemoDirectoryItem({ ...saved, startTime: undefined, endTime: undefined, place: undefined, price: undefined, applyUrl: undefined }), true);
  assert.equal(isDemoDirectoryItem({ ...saved, id: 'ev-1' }), false);
  assert.equal(isDemoDirectoryItem({ ...saved, name: '実在の朝ヨガ' }), false);
  assert.equal(isDemoDirectoryItem({ ...saved, date: '2027-01-10' }), false);
});

test('SNSアプリの中のブラウザを見分ける', () => {
  const ios = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
  assert.equal(isInAppBrowser(`${ios} Mobile/15E148 Instagram 350.0`), true);
  assert.equal(isInAppBrowser(`${ios} Mobile/15E148 [FBAN/FBIOS;FBAV/480.0]`), true);
  assert.equal(isInAppBrowser(`${ios} Mobile/15E148 Safari Line/14.0.0`), true);
  assert.equal(isInAppBrowser(`${ios} Version/18.0 Mobile/15E148 Safari/604.1`), false);
  assert.equal(isInAppBrowser('Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'), false);
});
