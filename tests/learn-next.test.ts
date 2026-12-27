import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { showLearnNext } from '../src/learn-next/preview';
import { BENEFITS, EXAMS, MATERIALS, PATHS, PEOPLE, exam } from '../src/learn-next/catalog';
import { ENTRY_FREE } from './fixtures/learn-next-entries';

const all = readdirSync('src/learn-next').filter((f) => /\.(ts|tsx)$/.test(f)).map((f) => readFileSync(`src/learn-next/${f}`, 'utf8')).join('\n');

test('本番のアドレスでは、試作を出さない', () => {
  const q = '?entry=learn-next';
  for (const h of ['yogai.net', 'www.yogai.net', 'stupendous-capybara-4ddef2.netlify.app', 'example.com']) assert.equal(showLearnNext(h, q), false, h);
  for (const h of ['localhost', 'deploy-preview-245--stupendous-capybara-4ddef2.netlify.app', 'abc-yogai.zak25g.workers.dev']) assert.equal(showLearnNext(h, q), true, h);
  assert.equal(showLearnNext('localhost', '?entry=learn'), false);
});

test('4つの目的に、すべての検定が入る。順番と受験の条件は別に書き、下の検定の合格を条件にしない', () => {
  assert.deepEqual(PATHS.map((p) => p.id), ['A', 'B', 'C', 'D']);
  const inPaths = PATHS.flatMap((p) => p.steps.flatMap((s) => (s.exam ? [s.exam] : [])));
  assert.deepEqual([...inPaths].sort(), EXAMS.map((e) => e.id).sort());
  for (const e of EXAMS) assert.match(e.condition, /ありません|決まっていません|募集要項/, e.name);
  assert.match(exam('pro').examiner, /検定協会/); assert.notEqual(exam('pro').examiner, exam('grade3').examiner);
});

test('まだ無いものに準備中と書く。会費が始まるものは、始まると書く', () => {
  for (const e of EXAMS.filter((x) => ['soon', 'design'].includes(x.status))) assert.ok(!e.action?.href, e.name);
  for (const m of MATERIALS) assert.ok(m.href || m.state, m.name);
  for (const id of ['grade3', 'yoga-manager'] as const) assert.match(exam(id).note!, /正会員の会費（月額）が始まります/);
  assert.match(exam('breath').note!, /会費が自動で始まることはありません/);
  assert.ok(BENEFITS.length && /受験料、講座料、専門資格の認定料は別です/.test(all));
  assert.doesNotMatch(all, /治る|改善します|国家資格です|政府公認|監修済/);
});

test('リンク先は、今ある画面か公式サイトだけ。保存も通信もしない', () => {
  const links = [...all.matchAll(/(?:href(?:=|: )|, )["'](\/[a-z/-]*)["']/g)].map((m) => m[1]);
  assert.ok(links.length > 10);
  for (const l of links) assert.ok(ENTRY_FREE.has(l), l);
  assert.doesNotMatch(all, /localStorage|sessionStorage|supabase|fetch\(/);
  assert.equal(PEOPLE.length, 3);
});
