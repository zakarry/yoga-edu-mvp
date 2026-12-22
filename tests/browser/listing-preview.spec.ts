import { test, expect } from '@playwright/test';

/*
  2026-12-23: 公開する前に、何が出て何が出ないかを確かめられるようにした。
  とくに先生は「活動名を書くと氏名は公開されない」ので、確認画面がそれを
  取り違えないことを見張る（取り違えると本名を公開してしまう）。
*/

test('先生：活動名を書いたら、氏名は「サイトに出ない」側に出る', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/listing/teacher');
  await expect(page.getByRole('heading', { name: '先生登録ページ' })).toBeVisible();

  await page.getByLabel(/^氏名/).fill('山田 太郎');
  await page.getByLabel(/^活動名/).fill('Taro Yoga');
  await page.getByLabel(/^メール/).fill('taro@example.com');
  // 活動地域は必須。空だとブラウザが送信を止めるので、確認画面にも進めない。
  await page.getByLabel(/^活動地域/).selectOption('東京');

  await page.getByRole('button', { name: '確認する' }).click();

  const open = page.getByTestId('listing-preview-public');
  const secret = page.getByTestId('listing-preview-private');
  await expect(open).toBeVisible();
  await expect(open).toContainText('サイトに出る名前');
  await expect(open).toContainText('Taro Yoga');
  await expect(open).not.toContainText('山田 太郎');
  await expect(secret).toContainText('山田 太郎');
  await expect(secret).toContainText('taro@example.com');
  // メールが公開側に出ていないこと。
  await expect(open).not.toContainText('taro@example.com');
});

test('先生：活動名が空なら、氏名がサイトに出る名前になる', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/listing/teacher');
  await page.getByLabel(/^氏名/).fill('山田 太郎');
  await page.getByLabel(/^メール/).fill('taro@example.com');
  await page.getByLabel(/^活動地域/).selectOption('東京');
  await page.getByRole('button', { name: '確認する' }).click();
  await expect(page.getByTestId('listing-preview-public')).toContainText('山田 太郎');
  await expect(page.getByTestId('listing-preview-private')).not.toContainText('山田 太郎');
});

test('連絡の入口が1つも無いときは、確認画面で伝える', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/listing/teacher');
  await page.getByLabel(/^氏名/).fill('山田 太郎');
  await page.getByLabel(/^メール/).fill('taro@example.com');
  await page.getByLabel(/^活動地域/).selectOption('東京');
  await page.getByRole('button', { name: '確認する' }).click();
  await expect(page.getByTestId('listing-preview-no-contact')).toBeVisible();

  await page.getByRole('button', { name: '戻って直す' }).click();
  await page.getByLabel(/^Webサイト$/).fill('https://example.com');
  await page.getByRole('button', { name: '確認する' }).click();
  await expect(page.getByTestId('listing-preview-no-contact')).toHaveCount(0);
});

test('クラブ：代表者とメールは「サイトに出ない」側に入る', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/listing/club');
  await page.getByLabel(/^クラブ名$/).fill('朝ヨガの会');
  await page.getByLabel(/^代表者$/).fill('鈴木 花子');
  await page.getByLabel(/^メール/).fill('club@example.com');
  await page.getByRole('button', { name: '確認する' }).click();
  await expect(page.getByTestId('listing-preview-public')).toContainText('朝ヨガの会');
  await expect(page.getByTestId('listing-preview-public')).not.toContainText('鈴木 花子');
  await expect(page.getByTestId('listing-preview-private')).toContainText('鈴木 花子');
  await expect(page.getByTestId('listing-preview-private')).toContainText('club@example.com');
});

test('入力画面で、運営だけが見るまとまりが分かれている', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/listing/event');
  const privatePanel = page.locator('.form-panel-private');
  await expect(privatePanel).toHaveCount(1);
  await expect(privatePanel).toContainText('運営だけが見る項目');
  await expect(privatePanel).toContainText('サイトに出ません');
  // 保存先が無い欄は置かない。
  await expect(page.getByLabel(/オンラインURL/)).toHaveCount(0);
});
