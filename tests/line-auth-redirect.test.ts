import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allowedOrigins, DEFAULT_REDIRECT, safeRedirect } from '../supabase/functions/line-auth/redirect.ts';

const base = allowedOrigins(undefined);

test('LINEログインの鍵は、yogai.net 以外には送らない', () => {
  assert.equal(safeRedirect('https://yogai.net', base), 'https://yogai.net/');
  assert.equal(safeRedirect('https://www.yogai.net/?entry=karte', base), 'https://www.yogai.net/?entry=karte');
  for (const bad of [
    'https://evil.example', 'https://yogai.net.evil.example', 'https://evil.example/https://yogai.net',
    'http://yogai.net', 'https://yogai.net@evil.example', 'javascript:alert(1)', '//evil.example', 'not a url', '', null, undefined,
  ]) assert.equal(safeRedirect(bad as string | null | undefined, base), DEFAULT_REDIRECT, String(bad));
});

test('戻り先の # 以降は捨てる（鍵はこちらで付け直す）', () => {
  assert.equal(safeRedirect('https://yogai.net/#access_token=x', base), 'https://yogai.net/');
});

test('移行テスト用の戻り先は、https の完全な一致だけ足せる', () => {
  const a = allowedOrigins(' https://yogai-test.netlify.app , http://insecure.example, https://x.example/path, nonsense ');
  assert.equal(safeRedirect('https://yogai-test.netlify.app/', a), 'https://yogai-test.netlify.app/');
  assert.equal(safeRedirect('https://other.netlify.app/', a), DEFAULT_REDIRECT);
  assert.equal(safeRedirect('http://insecure.example/', a), DEFAULT_REDIRECT);
  assert.equal(safeRedirect('https://x.example/', a), DEFAULT_REDIRECT);
});
