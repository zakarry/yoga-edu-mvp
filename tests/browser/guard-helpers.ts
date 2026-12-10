import type { Page } from '@playwright/test';

/** Counts every way the app can make sound: <audio>/new Audio(), Web Audio buffers, and speech synthesis. */
export async function installAudioSpy(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __soundEvents: string[] };
    w.__soundEvents = [];
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      if (this instanceof HTMLAudioElement) w.__soundEvents.push(`audio:${this.currentSrc || this.src}`);
      return play.call(this);
    };
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (this: AudioBufferSourceNode, ...args: Parameters<AudioBufferSourceNode['start']>) {
      w.__soundEvents.push('webaudio');
      return start.apply(this, args);
    };
    if (window.speechSynthesis) {
      const speak = window.speechSynthesis.speak.bind(window.speechSynthesis);
      window.speechSynthesis.speak = (u: SpeechSynthesisUtterance) => { w.__soundEvents.push(`tts:${u.text.slice(0, 20)}`); speak(u); };
    }
  });
}

export const soundEvents = (page: Page) => page.evaluate(() => (window as unknown as { __soundEvents: string[] }).__soundEvents);

/** Scroll through the whole page so components that start when they come into view get the chance. */
export async function scrollThrough(page: Page) {
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 600) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(120);
  }
}

export const SPORT_IDS = ['surfing', 'golf', 'running', 'soccer', 'american-football', 'baseball', 'tennis', 'swimming', 'sumo-budo', 'singers'];

/** Screens a visitor can open directly (logged out). */
export const SCREENS: Array<{ name: string; url: string }> = [
  { name: 'ホーム', url: '/' },
  { name: '診断', url: '/?entry=diagnosis' },
  { name: '探す', url: '/?entry=search' },
  { name: '学び・検定', url: '/?entry=learn' },
  { name: 'ヨガの聖地と文化', url: '/?entry=sacred' },
  { name: '太陽礼拝', url: '/?entry=surya-namaskar' },
  { name: 'カルテ', url: '/?entry=karte' },
  { name: 'AI先生', url: '/?entry=teacher' },
  ...SPORT_IDS.map((id) => ({ name: `目的別ヨガ:${id}`, url: `/?entry=sports&section=${id}` })),
];

/** Fill the free diagnosis so the result page shows the breathing panel too (ストレス軽減), then open the result. */
export async function openResultWithBreathing(page: Page) {
  await page.goto('/?entry=diagnosis');
  await page.getByRole('button', { name: '診断結果を見る' }).waitFor();
  await page.getByText('ストレス軽減', { exact: true }).first().click();
  await page.getByRole('button', { name: '診断結果を見る' }).click();
  await page.locator('.result-score-panel').waitFor();
}
