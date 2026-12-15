import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const PUBLIC = new URL('../public/', import.meta.url).pathname;

function images(dir: string, acc: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) images(p, acc);
    else if (/\.(png|jpe?g|webp)$/i.test(e.name)) acc.push(p);
  }
  return acc;
}

test('1枚で重すぎる画像を置かない', () => {
  // 2026-12-15まで、1枚500KB〜1.1MBのアーサナ画像が十数枚あった。
  // 同じ寸法のまま圧縮し直して97%減。新しく足すときも、この上限を超えないこと。
  const LIMIT = 200 * 1024;
  const heavy = images(PUBLIC)
    .map((p) => ({ p: p.replace(PUBLIC, ''), size: statSync(p).size }))
    .filter((f) => f.size > LIMIT)
    .sort((a, b) => b.size - a.size);
  assert.deepEqual(
    heavy.map((f) => `${f.p} (${Math.round(f.size / 1024)}KB)`),
    [],
    '200KBを超える画像がある。寸法は変えずに WebP quality 85 で保存し直すこと',
  );
});

test('画像ぜんぶで5MBを超えない', () => {
  const total = images(PUBLIC).reduce((s, p) => s + statSync(p).size, 0);
  assert.ok(total < 5 * 1024 * 1024, `画像の合計が ${Math.round(total / 1024)}KB ある（上限5MB）`);
});

test('差し替えた画像の参照が .png のまま残っていない', () => {
  assert.ok(!existsSync(join(PUBLIC, 'pose-uttanasana-gentle-v2.png')), '古いPNGが残っている');
  assert.ok(existsSync(join(PUBLIC, 'pose-uttanasana-gentle-v2.webp')), 'WebPが無い');
});
