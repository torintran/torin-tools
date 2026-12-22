import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { encodeWav } from '../../src/shared/media/sound.ts';

const clip = fileURLToPath(new URL('../fixtures/clip.webm', import.meta.url));
/** A tone with a silent middle: one second on, one off, one on. */
function wav(name = 'beep.wav') {
  const rate = 16_000, data = Float32Array.from({ length: rate * 3 }, (_, index) => index >= rate && index < rate * 2 ? 0 : Math.sin(index / rate * 440 * 2 * Math.PI) * .4);
  return { name, mimeType: 'audio/wav', buffer: Buffer.from(encodeWav({ rate, channels: [data] })) };
}
const input = (page: Page) => page.locator('input[type=file]').first();
const go = (page: Page) => page.locator('.panel button[type=submit]').click();
const result = (page: Page) => page.locator('.file-result').first();
async function save(page: Page) {
  const waiting = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download', exact: true }).last().click();
  return readFile(await (await waiting).path());
}

test('converts WAV to MP3 and a video to MP3', async ({ page }) => {
  await page.goto('/wav-to-mp3/');
  await input(page).setInputFiles([wav()]);
  await go(page);
  await expect(result(page)).toContainText('beep.mp3');
  const bytes = await save(page);
  expect(bytes[0]).toBe(0xff);
  expect(bytes[1] & 0xe0).toBe(0xe0);
  await page.goto('/video-to-mp3/');
  await input(page).setInputFiles(clip);
  await go(page);
  await expect(result(page)).toContainText('clip.mp3', { timeout: 20_000 });
});

test('trims at the time the player shows, and removes silence', async ({ page }) => {
  await page.goto('/audio-trimmer/');
  await input(page).setInputFiles([wav()]);
  const player = page.locator('.source-player audio');
  await expect.poll(() => player.evaluate((audio: HTMLAudioElement) => audio.readyState)).toBeGreaterThan(0);
  await player.evaluate((audio: HTMLAudioElement) => { audio.currentTime = 2; });
  await page.getByRole('button', { name: 'Start here' }).click();
  await expect(page.getByLabel('Start', { exact: true })).toHaveValue('0:02');
  await go(page);
  await expect(result(page)).toContainText('0:01');
  await page.getByLabel('Start', { exact: true }).fill('9');
  await go(page);
  await expect(page.locator('.tool-feedback')).toContainText('after the end');
  await page.goto('/remove-silence/');
  await input(page).setInputFiles([wav()]);
  await go(page);
  await expect(result(page)).toContainText('0:02.2');
});

test('converts, trims and mutes video', async ({ page }) => {
  await page.goto('/video-trimmer/');
  await input(page).setInputFiles(clip);
  await page.getByLabel('End', { exact: true }).fill('1');
  await page.getByRole('combobox', { name: 'Save as' }).click();
  await page.getByRole('option', { name: 'WebM' }).click();
  await go(page);
  await expect(result(page)).toContainText('clip-cut.webm', { timeout: 30_000 });
  await expect(result(page)).toContainText('0:01');
  const made = await save(page);
  await page.goto('/video-inspector/');
  await input(page).setInputFiles({ name: 'made.webm', mimeType: 'video/webm', buffer: made });
  await expect(page.locator('.value-rows')).toContainText('Picture size');
  await expect(page.getByLabel('Picture size', { exact: true })).toHaveValue('160 × 90 px');
});

test('takes pictures and a GIF from a video', async ({ page }) => {
  await page.goto('/video-to-images/');
  await input(page).setInputFiles(clip);
  await go(page);
  await expect(page.locator('.file-result')).toHaveCount(2, { timeout: 20_000 });
  await page.goto('/video-to-gif/');
  await input(page).setInputFiles(clip);
  await page.getByLabel('Width', { exact: true }).fill('80');
  await go(page);
  await expect(result(page)).toContainText('80 × 45 px', { timeout: 20_000 });
  expect((await save(page)).subarray(0, 6).toString()).toBe('GIF89a');
});

test('makes a tone and counts taps', async ({ page }) => {
  await page.goto('/tone-generator/');
  await page.getByRole('spinbutton', { name: 'Frequency' }).fill('880');
  await expect(page.locator('.result-value')).toHaveText('A5');
  await expect.poll(() => page.locator('.sound-preview audio').evaluate((audio: HTMLAudioElement) => audio.duration)).toBeCloseTo(5, 1);
  await page.goto('/bpm-counter/');
  const pad = page.locator('.tap-pad');
  for (let tap = 0; tap < 4; tap++) { await pad.click(); await page.waitForTimeout(250); }
  await expect(pad.locator('strong')).not.toHaveText('–');
  await page.goto('/metronome/');
  await page.getByRole('button', { name: 'Faster' }).click();
  await expect(page.getByLabel('Beats per minute').first()).toHaveValue('121');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.locator('.metronome-beats [data-on]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.locator('.metronome-beats [data-on]')).toHaveCount(0);
});

test('says why a recording could not start', async ({ page }) => {
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError')); });
  await page.goto('/voice-recorder/');
  await page.getByRole('button', { name: 'Start recording' }).click();
  await expect(page.locator('.tool-feedback')).toContainText('Permission was not given');
  await expect(page.getByRole('button', { name: 'Start recording' })).toBeEnabled();
});

test('records a voice and saves it as MP3', async ({ page }) => {
  // A tone stands in for the microphone.
  await page.addInitScript(() => { navigator.mediaDevices.getUserMedia = async () => { const audio = new AudioContext(), tone = audio.createOscillator(), out = audio.createMediaStreamDestination(); tone.connect(out); tone.start(); await audio.resume(); return out.stream; }; });
  await page.goto('/voice-recorder/');
  await page.getByRole('button', { name: 'Start recording' }).click();
  await expect(page.getByRole('timer')).toHaveText('0:01', { timeout: 10_000 });
  await page.getByRole('button', { name: 'Stop' }).click();
  await expect(page.locator('.recorder-result')).toBeVisible();
  expect((await save(page)).length).toBeGreaterThan(2000);
});

test('player, tone, metronome and recorder have no accessibility problems', async ({ page }) => {
  for (const id of ['audio-trimmer', 'tone-generator', 'metronome', 'bpm-counter', 'screen-recorder', 'webcam-photo', 'crop-video']) {
    await page.goto(`/${id}/`);
    if (id === 'audio-trimmer') await input(page).setInputFiles([wav()]);
    if (id === 'crop-video') await input(page).setInputFiles(clip);
    await page.waitForTimeout(300);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((item) => `${id}: ${item.id} ${item.nodes[0].html}`)).toEqual([]);
  }
});
