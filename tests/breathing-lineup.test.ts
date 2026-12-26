import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { BREATHING_CERTS, BREATHING_LEARN, TEXTBOOK } from '../src/lib/breathingLineup';

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
});

test('利用者の画面に「第5版」を本の版として出さない（管理者の確認画面だけは内部の版を残す）', () => {
  const hits = files('src').filter((f) => !f.endsWith('BM5AdminPage.tsx') && !f.endsWith('breathingLineup.ts') && readFileSync(f, 'utf8').includes('第5版'));
  assert.deepEqual(hits, []);
});

test('教材6つと資格2つを、名前を重ねずに分ける', () => {
  const all = [...BREATHING_LEARN, ...BREATHING_CERTS];
  assert.deepEqual(all.map((i) => i.name).sort(), ['AI先生', '呼吸の科学', '呼吸カルテ', '呼吸ドリル', '呼吸トレーナー', '呼吸図鑑', '呼吸マネージャー', '呼吸検定'].sort());
  assert.equal(new Set(all.map((i) => i.role)).size, 8);
});

test('まだ無いもの（資格・ドリル・カルテ）は準備中。料金や合格点を書かない', () => {
  for (const id of ['kentei', 'manager', 'karte', 'drill']) {
    assert.equal([...BREATHING_LEARN, ...BREATHING_CERTS].find((i) => i.id === id)?.ready, false, id);
  }
  for (const c of [...BREATHING_LEARN, ...BREATHING_CERTS]) assert.doesNotMatch(c.text, /\d+\s*(円|％|%|問|分|点)|治る|改善|予防/);
});

test('呼吸マネージャーは専門資格で、医療の資格ではないと書く', () => {
  const m = BREATHING_CERTS.find((c) => c.id === 'manager')!;
  assert.equal(m.role, '専門資格');
  assert.match(m.text, /医療の資格ではありません/);
  const learn = readFileSync('src/components/LearnHubPage.tsx', 'utf8');
  assert.doesNotMatch(learn, /呼吸マネージャー/, '一般向けの欄に専門資格を置かない');
});

test('「呼吸図鑑」は図鑑を開く。教科書は教科書として開く', () => {
  const app = readFileSync('src/App.tsx', 'utf8');
  assert.doesNotMatch(app, /yogaorg\.jp\/breathing/);
  assert.equal(TEXTBOOK.url, 'https://yogaorg.jp/breathing/');
});
