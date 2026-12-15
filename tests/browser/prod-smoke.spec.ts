import { test, expect } from '@playwright/test';
import { openResultWithBreathing } from './guard-helpers';

// The main visitor journeys, run daily against the live site by .github/workflows/prod-smoke.yml
// (PRACTICE_BASE_URL=https://yogai.net) and on every push against the local build.
// Checks only things a logged-out visitor can do; nothing here writes data.
const EXPECTED_ERRORS = [/Supabase is not configured/];

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => { if (!EXPECTED_ERRORS.some((re) => re.test(e.message))) errors.push(e.message); });
  (page as unknown as { __errors: string[] }).__errors = errors;
});
test.afterEach(async ({ page }) => {
  expect((page as unknown as { __errors: string[] }).__errors, 'ページのエラー').toEqual([]);
});

test('ホームが開き、診断・AI先生・スポーツヨガ／発声ヨガの入口がある', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('無料AI診断を始める').first()).toBeVisible();
  await expect(page.getByText('スポーツヨガ').first()).toBeVisible();
  await expect(page.getByText('発声ヨガ').first()).toBeVisible();
  await expect(page.locator('button.mbn-center')).toBeVisible();
});

test('診断 → 結果：タイプ、伸ばしどころ、スコアの理由、呼吸法は「はじめる」待ち', async ({ page }) => {
  await openResultWithBreathing(page);
  await expect(page.getByText('あなたの診断タイプ').first()).toBeVisible();
  await expect(page.locator('.result-focus-line')).toContainText('伸ばしどころ');
  await expect(page.locator('.result-score-card.is-focus')).toHaveCount(1);
  await expect(page.locator('.result-score-grow').first()).toContainText('伸ばすには');
  await expect(page.locator('.breathing-panel').getByRole('button', { name: 'はじめる' })).toBeVisible();
});

test('スポーツヨガ：サッカーに選手の言葉と出典がある', async ({ page }) => {
  await page.goto('/?entry=sports&section=soccer');
  const voice = page.locator('.sports-yoga-voice').first();
  await expect(voice).toBeVisible();
  await expect(voice).toContainText('ギグス');
  await expect(voice.locator('a')).toHaveAttribute('href', /^https:\/\//);
});

test('探す：掲載がなくても行き止まりにならない', async ({ page }) => {
  await page.goto('/?entry=search');
  const start = page.getByTestId('search-empty-start');
  const map = page.locator('.search-input-panel');
  await expect(start.or(map).first()).toBeVisible();
});

test('AI先生の画面が開く（LINEのAI先生は会話から）', async ({ page }) => {
  await page.goto('/?entry=teacher');
  await expect(page.getByPlaceholder('AI先生に話しかける')).toBeVisible();
});
