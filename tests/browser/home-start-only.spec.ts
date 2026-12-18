import { test, expect } from '@playwright/test';

test('ホームは「今日、何をする？」だけ：初めての人は診断、診断済みの人は「あなたの今日」から', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.getByRole('button', { name: '無料AI診断を始める' })).toHaveCount(1);
  for (const gone of ['近くのヨガを、地図から探す。', 'ヨガを教えている方へ', '今日のルーティーン', 'Yoga AIでできること']) {
    await expect(page.locator('.top-renewal').getByText(gone)).toHaveCount(0);
  }
  await expect(page.locator('.menu-toggle')).toBeHidden();

  await page.getByRole('button', { name: '無料AI診断を始める' }).click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  await expect(page.getByTestId('top-today-card')).toBeVisible();
  await expect(page.getByRole('button', { name: '今日の実践を始める' })).toBeVisible();
  // 2026-12-16: 「目的別ヨガ」を「スポーツヨガ」「発声ヨガ」の2つに分けたので12→13。
  // 2026-12-18: 「人前に立つ人へ」を足して13→14。増やすときは意図して増やす。
  await expect(page.locator('.top-other-grid button')).toHaveCount(14);
  // 診断のおすすめが呼吸でも、見出しは今日の実践で実際に行うアーサナの名前を出す。
  const asanaName = (await page.locator('.top-today-title').innerText()).match(/今日は「(.+)」から/)?.[1] ?? '';
  await page.getByRole('button', { name: '今日の実践を始める' }).click();
  await expect(page.getByTestId('today-practice-intro')).toContainText(asanaName);
  await page.getByRole('button', { name: 'ホームに戻る' }).click();
  await page.getByRole('button', { name: 'ヨガAIドリルに挑戦' }).click();
  await expect(page.getByText('ヨガAIドリル｜検定対策')).toBeVisible();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  // ホームの「ほかのことをする」から太陽礼拝へ
  await page.getByRole('button', { name: '太陽礼拝', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'インド政府AYUSH省 公認 太陽礼拝' })).toBeVisible();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  // ホームの「ほかのことをする」からムドラへ。一つ選ぶと、効用は伝統的な説明として研究の位置づけと一緒に出る。
  await page.getByRole('button', { name: 'ムドラ', exact: true }).click();
  await expect(page.getByTestId('mudra-page').locator('.mudra-card')).toHaveCount(22);
  await page.getByTestId('mudra-card-jnana').click();
  const detail = page.getByTestId('mudra-detail');
  await expect(detail.getByRole('heading', { name: 'ジュニャーナ・ムドラ' })).toBeVisible();
  await expect(detail.getByRole('heading', { name: '資料に記載された効用（伝統的な説明）' })).toBeVisible();
  await expect(detail.locator('.mudra-research')).toContainText('比較試験の結果ではない');
  await expect(detail.locator('.mudra-caution li').first()).toBeVisible();
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  // バンダ：4つそれぞれに「行わない人」が出て、電車yogaでの添え方は編集上の補足として分かれている。
  await page.getByRole('button', { name: 'バンダ', exact: true }).click();
  const bandha = page.getByTestId('bandha-page');
  await expect(bandha.getByRole('heading', { name: '行わない人' })).toHaveCount(4);
  await expect(page.getByTestId('bandha-maha')).toContainText('妊娠中の人');
  await expect(page.getByTestId('bandha-train')).toContainText('立っているときは行いません');
  await expect(page.getByTestId('bandha-train')).toContainText('編集上の補足');
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  // ホームの電車yoga：押すと、座ったままの組み立て画面（足指yoga → 呼吸 → 選べる瞑想）が直接開く。
  await expect(page.getByTestId('top-train-card')).toContainText('毎日の通勤で');
  await page.getByTestId('top-train-card').getByRole('button', { name: '電車yogaを始める' }).click();
  await expect(page.getByTestId('train-yoga-setup').locator('.today-practice-list li')).toHaveCount(4);
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  // そのあと「今日の実践を始める」を押すと、いつもの5つから始まる。
  await page.getByRole('button', { name: '今日の実践を始める' }).click();
  await expect(page.getByTestId('today-practice-intro').locator('.today-practice-list li')).toHaveCount(5);
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  // 足指yoga：3つのコースと6つの動き。コースは音声なしで進み、動きの詳細は研究の位置づけと一緒に出る。
  await page.getByRole('button', { name: '足指yoga', exact: true }).click();
  const toe = page.getByTestId('toe-yoga-page');
  await expect(toe.locator('.toe-course')).toHaveCount(3);
  await expect(toe.locator('.mudra-card')).toHaveCount(6);
  await page.getByTestId('toe-course-wakagaeri').getByRole('group').getByText('流れと注意点を読む').click();
  await expect(page.getByTestId('toe-course-wakagaeri')).toContainText('企画名');
  await page.getByTestId('toe-course-balance').getByRole('button', { name: /始める/ }).click();
  await expect(page.getByTestId('toe-runner-balance')).toContainText('足裏の3点を感じる');
  // 工程図は文字を含まないので、見出しと説明が画面側の文字として出る。
  await expect(page.getByTestId('toe-runner-balance').locator('.toe-frame-image')).toBeVisible();
  await page.getByTestId('toe-course-balance').getByRole('button', { name: 'やめる' }).click();
  await page.getByTestId('toe-card-foot_doming').click();
  const toeDetail = page.getByTestId('toe-detail');
  await expect(toeDetail.getByRole('heading', { name: '土踏まずを軽く持ち上げる' })).toBeVisible();
  await expect(toeDetail.getByTestId('toe-frame-count')).toContainText('1／2');
  await expect(toeDetail.locator('.toe-frame-heading')).toContainText('力を抜いて置く');
  await toeDetail.getByRole('button', { name: '次へ' }).click();
  await expect(toeDetail.getByTestId('toe-frame-count')).toContainText('2／2');
  await expect(toeDetail.locator('.toe-frame-heading')).toContainText('土踏まずを少し持ち上げる');
  await toeDetail.getByText('資料に記載された効用・研究の位置づけ・出典を読む').click();
  await expect(toeDetail.locator('.mudra-research')).toContainText('研究の位置づけ');
  await page.locator('.mobile-bottom-nav button', { hasText: 'ホーム' }).click();
  await expect(page.getByRole('button', { name: '無料AI診断を始める' })).toHaveCount(0);

  await page.locator('.mobile-bottom-nav button', { hasText: 'メニュー' }).click();
  for (const item of ['ログイン / 無料会員登録', '学び・検定・図鑑', '先生AI診断', '先生・スクール・イベントを掲載する']) {
    await expect(page.locator('.mobile-menu-list').getByRole('button', { name: item })).toBeVisible();
  }
});

test('Pro Yoga：「ドリルで学習を始める」でドリルが開き、学びの一覧の項目名と中身が合う', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await page.locator('.mobile-bottom-nav button', { hasText: 'メニュー' }).click();
  await page.locator('.mobile-menu-list').getByRole('button', { name: '学び・検定・図鑑' }).click();
  await page.getByRole('button', { name: 'ヨガAIドリル（検定対策）' }).click();
  await expect(page.getByText('ヨガAIドリル｜検定対策')).toBeVisible();
  await page.locator('.mobile-bottom-nav button', { hasText: 'メニュー' }).click();
  await page.locator('.mobile-menu-list').getByRole('button', { name: 'Pro Yoga' }).first().click();
  await page.getByRole('button', { name: 'ドリルで学習を始める' }).click();
  await expect(page.getByText('ヨガAIドリル｜検定対策')).toBeVisible();
});
