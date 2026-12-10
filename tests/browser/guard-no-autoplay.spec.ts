import { test, expect } from '@playwright/test';
import { installAudioSpy, soundEvents, scrollThrough, SCREENS, openResultWithBreathing } from './guard-helpers';

// Sound must start only after the person presses a start/play button (owner report 2026-12-10:
// Box Breathing started by itself on the diagnosis result page).
for (const screen of SCREENS) {
  test(`音が勝手に鳴らない: ${screen.name}`, async ({ page }) => {
    await installAudioSpy(page);
    await page.goto(screen.url);
    await page.waitForTimeout(1500);
    await scrollThrough(page);
    await page.waitForTimeout(1500);
    expect(await soundEvents(page)).toEqual([]);
  });
}

test('音が勝手に鳴らない: 診断結果（呼吸法の枠あり）', async ({ page }) => {
  await installAudioSpy(page);
  await openResultWithBreathing(page);
  await page.waitForTimeout(1500);
  await scrollThrough(page);
  await page.waitForTimeout(1500);
  expect(await soundEvents(page)).toEqual([]);
});
