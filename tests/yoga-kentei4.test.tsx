import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React, { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { YogaKentei4Page } from '../src/components/YogaKentei4Page';
import { KENTEI4, KENTEI4_STATE, TRIAL_FIELDS, buildTrial, type Kentei4State } from '../src/lib/yogaKentei4';
import { drillEntries } from '../src/drillData';

(globalThis as unknown as { React: typeof React }).React = React;

const no = () => undefined;
const html = (state: Kentei4State, signedIn = false) => renderToStaticMarkup(createElement(YogaKentei4Page, { state, signedIn, onBackHome: no, onSignUp: no, onOpenYogaZukan: no, onOpenBreathingZukan: no, onOpenAITeacher: no, onOpenAsana: no, onOpenBreath: no, onOpenMeditation: no }));

test('申請なしで受けられる間は、連盟の受験画面だけへつなぐ。合格証の条件と会費も書く', () => {
  const t = html('open');
  assert.equal(KENTEI4_STATE, 'open');
  assert.ok(t.includes(KENTEI4.exam) && !t.includes('1lejend.com'));
  assert.doesNotMatch(t, /お休みしています|届いている方/);
  assert.match(t, /正会員の方に発行しています。正会員には、月額の会費がかかります/);
  assert.match(t, /80点以上（100点満点）で合格です。時間の制限はなく、何度でも受けられます/);
  assert.match(t, /合格の記録は、連盟には残りません/);
  for (const s of ['paused', 'external'] as const) assert.ok(!html(s).includes(KENTEI4.exam));
});

test('受付を休んでいる間は、申請フォームへのリンクを出さない。動いている間だけ出す', () => {
  assert.ok(!html('paused').includes('1lejend.com'));
  assert.match(html('paused'), /お休みしています/);
  assert.ok(html('external').includes(KENTEI4.form));
  assert.doesNotMatch(html('external'), /お休みしています/);
});

test('どの状態でも、申請した人への案内、問い合わせ先、腕試しがある', () => {
  for (const s of ['open', 'paused', 'external'] as const) for (const w of ['すでに申請した方へ', KENTEI4.mail, KENTEI4.contact, '腕試しを始める', '登録なし']) assert.ok(html(s).includes(w), `${s} ${w}`);
});

test('まだできないことを、できるように書かない。会費の条件と、LINEの任意を書く', () => {
  const t = html('paused') + html('open');
  assert.match(t, /ヨガ検定4級の試験ではなく、合否はありません/);
  assert.match(t, /正会員の会費（月額）が始まります/);
  assert.match(t, /追加しなくても、腕試しと学習は使えます/);
  assert.match(t, /友だち追加とは別の手続きです/);
  assert.doesNotMatch(t, /デジタルバッジ|合格証を発行|治る|改善し|国家資格|政府/);
  assert.ok(!html('paused', true).includes('無料会員登録・ログイン'), '登録ずみの人には出さない');
});

test('腕試し：4分野から2問ずつ。今のドリルの項目だけを使い、正解は選択肢の中に1つだけ', () => {
  for (let n = 0; n < 200; n += 1) {
    const q = buildTrial();
    assert.deepEqual(q.map((x) => x.field), TRIAL_FIELDS.flatMap((f) => [f.id, f.id]));
    assert.equal(new Set(q.map((x) => x.entryId)).size, 8);
    for (const x of q) {
      const e = drillEntries.find((y) => y.id === x.entryId)!;
      assert.equal(x.choices.length, 4); assert.equal(new Set(x.choices).size, 4);
      assert.equal(x.choices[x.correctIndex], e.def);
    }
  }
  // 出る説明の文に、体の効果を言い切るものを入れない。
  for (const f of TRIAL_FIELDS) for (const id of f.entries) assert.doesNotMatch(drillEntries.find((e) => e.id === id)!.def, /治|改善|解消|効果|代謝|身長/, id);
});

test('学び・検定と案内の一覧から行ける。4級のページは検索に出す', () => {
  assert.match(readFileSync('src/components/LearnHubPage.tsx', 'utf8'), /ヨガ検定4級（無料）/);
  assert.match(readFileSync('src/components/SiteMapPage.tsx', 'utf8'), /'kentei-4'/);
});
