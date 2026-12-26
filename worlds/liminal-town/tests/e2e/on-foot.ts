import { expect, type Page } from '@playwright/test';
import type { CameraView } from '../../src/engine/camera';

/** Moving the camera about in the browser tests, with the keys the owner uses (steps 7.10 and 7.10b). */

export const cameraOf = (page: Page): Promise<CameraView> =>
  page.evaluate(() => {
    const view = window.__town?.fly.getView();
    if (!view) throw new Error('The app has no test hooks.');
    return view;
  });

export const setView = (page: Page, view: CameraView) => page.evaluate((v) => window.__town?.fly.setView(v), view);

/** Holds keys for a while, as the owner does. */
export async function hold(page: Page, keys: readonly string[], ms: number): Promise<void> {
  for (const key of keys) await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  for (const key of [...keys].reverse()) await page.keyboard.up(key);
}

/** Holds a key until the camera is where it should be, however slowly this machine draws. */
export async function holdUntil(page: Page, key: string, there: (p: CameraView['p']) => boolean): Promise<void> {
  await page.keyboard.down(key);
  await expect(async () => expect(there((await cameraOf(page)).p)).toBe(true)).toPass({ timeout: 10_000 });
  await page.keyboard.up(key);
}

/** The camera once it's stopped moving: the eye takes a moment to settle, longer on a slow machine. */
export async function settled(page: Page): Promise<CameraView> {
  await expect(async () => {
    const before = await cameraOf(page);
    // Several frames, however long this machine takes over them.
    await page.evaluate(async () => {
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    });
    expect(await cameraOf(page)).toEqual(before);
  }).toPass();
  return cameraOf(page);
}
