import { readFile } from 'node:fs/promises';
import { expect, test, type Download, type Page } from '@playwright/test';
import { readPng, readZip, type DecodedPng } from '../files';
import { openApp, watchForProblems } from './helpers';

/*
 * Stills and loops (SPEC §3, §6.12). Playwright catches each download, so these tests read
 * exactly the file that would land in Downloads, with readers written from the PNG and zip
 * standards rather than the app's own code.
 */

const STAMP = String.raw`\d{4}-\d{2}-\d{2}_\d{6}`;
// Software WebGL draws slowly, and a loop is many frames.
const LOOP_TIMEOUT = 180_000;

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
  // A still preview, so a still is taken at a known place in the loop.
  await page.getByRole('button', { name: 'Play or pause' }).click();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

/** Sets loop settings straight, then has the app catch up, as the panel would. */
async function setLoop(page: Page, values: { loop: number; fps: number; out: number }) {
  await page.evaluate((values) => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    Object.assign(town.params, values);
    town.transport.loopChanged();
    town.sync();
  }, values);
}

/** Draws the frame at `t01` as the preview does and reads it back, RGBA bottom row first. */
function drawAndRead(page: Page, t01: number) {
  return page.evaluate((t01) => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    town.drawAt(t01);
    const { width, height, pixels } = town.renderer.read();
    return { width, height, pixels: [...pixels] };
  }, t01);
}

/** How many pixels of `png` differ from `small` enlarged `scale` times with nearest neighbour. */
function differenceFromEnlarged(
  png: DecodedPng,
  small: { width: number; height: number; pixels: number[] },
  scale: number,
): number {
  const { width, height } = png.header;
  let different = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = ((small.height - 1 - Math.floor(y / scale)) * small.width + Math.floor(x / scale)) * 4;
      const to = (y * width + x) * 3;
      for (let c = 0; c < 3; c++) {
        if (png.rgb[to + c] !== small.pixels[from + c]) {
          different++;
          break;
        }
      }
    }
  }
  return different;
}

async function bytesOf(download: Download): Promise<Uint8Array> {
  return new Uint8Array(await readFile(await download.path()));
}

test('Save still downloads one crisp 4K PNG of the shot, with its settings inside', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Diner booth', exact: true }).click();
  await page.locator('#p-mood').selectOption('rain-late');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save still' }).click(),
  ]);

  expect(download.suggestedFilename()).toMatch(new RegExp(`^${STAMP}_diner-booth_rain-late\\.png$`));
  await expect(page.locator('.toast')).toHaveText(`Downloaded ${download.suggestedFilename()}`);

  const png = readPng(await bytesOf(download));
  expect(png.header).toEqual({ width: 3840, height: 2160, bitDepth: 8, colour: 2 });
  const settings = JSON.parse(png.text['liminal-town'] ?? '{}') as {
    settings?: Record<string, unknown>;
  };
  expect(settings.settings).toMatchObject({ mood: 'rain-late', out: 2160 });

  // The preview is paused, so drawing again gives the same frame: every pixel of the still
  // is that frame's pixel, as an exact 8×8 square.
  const t01 = await page.evaluate(() => window.__town?.transport.t01 ?? Number.NaN);
  const small = await drawAndRead(page, t01);
  expect(small.height).toBe(270);
  expect(differenceFromEnlarged(png, small, 8)).toBe(0);
});

test('a still away from every shot is named "view"', async ({ page }) => {
  await page.evaluate(() => {
    const fly = window.__town?.fly;
    if (!fly) throw new Error('The app has no test hooks.');
    fly.setView({ ...fly.getView(), yaw: fly.getView().yaw + 0.3 });
  });
  await setLoop(page, { loop: 6, fps: 24, out: 1080 });
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Save still' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(new RegExp(`^${STAMP}_view_sodium-night\\.png$`));
  expect(readPng(await bytesOf(download), { decode: false }).header.width).toBe(1920);
});

test('a 2 s, 24 fps, 1080p loop downloads as one zip that loops seamlessly', async ({ page }) => {
  test.setTimeout(LOOP_TIMEOUT);
  // Rain moves in every frame, so the seam check has something to catch.
  await page.getByRole('button', { name: 'Under the lamp', exact: true }).click();
  await page.locator('#p-mood').selectOption('rain-late');
  await setLoop(page, { loop: 2, fps: 24, out: 1080 });

  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: LOOP_TIMEOUT }),
    page.getByRole('button', { name: 'Export loop' }).click(),
  ]);
  const fileName = download.suggestedFilename();
  expect(fileName).toMatch(
    new RegExp(`^${STAMP}_under-the-lamp_rain-late_2s_24fps_1920x1080\\.zip$`),
  );
  await expect(page.locator('.toast')).toHaveText(`Downloaded ${fileName}`);
  await expect(page.getByRole('button', { name: 'Export loop' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeHidden();

  // One folder named like the zip, holding exactly the frames and the two notes.
  const folder = fileName.replace(/\.zip$/, '');
  const entries = readZip(await bytesOf(download));
  const frames = Array.from({ length: 48 }, (_, i) => `frame_${String(i).padStart(5, '0')}.png`);
  expect(entries.map((entry) => entry.name)).toEqual([
    `${folder}/`,
    ...frames.map((frame) => `${folder}/${frame}`),
    `${folder}/render.json`,
    `${folder}/README.txt`,
  ]);
  const file = (name: string) => {
    const entry = entries.find((candidate) => candidate.name === `${folder}/${name}`);
    if (!entry) throw new Error(`The zip has no ${name}.`);
    return entry.data;
  };
  for (const frame of frames) {
    expect(readPng(file(frame), { decode: false }).header).toEqual({
      width: 1920,
      height: 1080,
      bitDepth: 8,
      colour: 2,
    });
  }

  const render = JSON.parse(new TextDecoder().decode(file('render.json'))) as Record<string, unknown>;
  expect(render).toMatchObject({
    app: 'liminal-town',
    kind: 'loop',
    frames: 48,
    fps: 24,
    seconds: 2,
    width: 1920,
    height: 1080,
    snapshot: { app: 'liminal-town', settings: { mood: 'rain-late', loop: 2, fps: 24, out: 1080 } },
  });
  expect(Date.parse(String(render.finished))).toBeGreaterThanOrEqual(Date.parse(String(render.started)));
  const readme = new TextDecoder().decode(file('README.txt'));
  expect(readme).toContain('timeline at 1920x1080 and 24 fps');
  expect(readme).toContain('image sequences');

  // The seam: the first frame is exactly what the app draws at t01 = 1, the frame after
  // the last. Halfway through, the rain has moved, so the check isn't trivially true.
  const first = readPng(file(frames[0]!));
  expect(differenceFromEnlarged(first, await drawAndRead(page, 1), 4)).toBe(0);
  const middle = readPng(file(frames[24]!));
  expect(differenceFromEnlarged(middle, await drawAndRead(page, 0.5), 4)).toBe(0);
  expect(Buffer.compare(Buffer.from(first.rgb), Buffer.from(middle.rgb))).not.toBe(0);
});

test('Cancel stops a loop and downloads nothing', async ({ page }) => {
  test.setTimeout(LOOP_TIMEOUT);
  let downloads = 0;
  page.on('download', () => downloads++);
  await setLoop(page, { loop: 20, fps: 30, out: 2160 });

  await page.getByRole('button', { name: 'Export loop' }).click();
  await expect(page.locator('#time')).toHaveText(/^Frame [2-9] \/ 600$/, { timeout: 60_000 });
  // While it runs, the panels and camera wait, so nothing changes halfway through.
  await expect(page.locator('#rail')).toHaveJSProperty('inert', true);
  await expect(page.locator('#view')).toHaveJSProperty('inert', true);
  await expect(page.getByRole('button', { name: 'Save still' })).toBeDisabled();

  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.toast')).toHaveText('Export cancelled. Nothing was downloaded.');
  await expect(page.getByRole('button', { name: 'Export loop' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeHidden();
  await expect(page.locator('#rail')).toHaveJSProperty('inert', false);
  await expect(page.locator('#time')).toHaveText(/ \/ 20\.00 s$/);
  // Long enough for a download to have started, had there been one.
  await page.waitForTimeout(1500);
  expect(downloads).toBe(0);
});
