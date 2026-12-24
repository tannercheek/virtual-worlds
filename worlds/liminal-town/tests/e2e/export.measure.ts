import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { readZip } from '../files';
import { openApp } from './helpers';

/*
 * Measures loop export (SPEC §8: at least 4 frames per second at 4K) on the owner's check
 * from step 1.10: "Diner booth", "Rain, late", 6 s at 24 fps, 4K. Run with
 * `npx playwright test --project=measure`. Headless tests draw with software WebGL, so the
 * drawing part is far slower here than on a real GPU. The PNG and zip part is the same.
 * Writes the numbers and the zip into tests/artifacts/export/.
 */

const OUT = 'tests/artifacts/export';
// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const PNG_MODULE = '/src/engine/png.ts';
type PngModule = typeof import('../../src/engine/png');

test('a 6 s 4K loop: speed and size', async ({ page }) => {
  test.setTimeout(600_000);
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
  await page.getByRole('button', { name: 'Diner booth', exact: true }).click();
  await page.locator('#p-mood').selectOption('rain-late');
  await page.evaluate(() => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    Object.assign(town.params, { loop: 6, fps: 24, out: 2160 });
    town.transport.loopChanged();
    town.sync();
  });

  // The parts on their own: drawing a frame, and writing it as a 4K PNG.
  const parts = await page.evaluate(async (module) => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    const { encodePng } = (await import(module)) as PngModule;
    const runs = 24;
    let drawing = 0;
    let writing = 0;
    let bytes = 0;
    for (let i = 0; i < runs; i++) {
      const start = performance.now();
      town.drawAt(i / runs);
      const picture = town.renderer.read();
      const drawn = performance.now();
      bytes += (await encodePng(picture, 8)).length;
      writing += performance.now() - drawn;
      drawing += drawn - start;
    }
    return { drawMs: drawing / runs, pngMs: writing / runs, pngBytes: bytes / runs };
  }, PNG_MODULE);

  const started = Date.now();
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 600_000 }),
    page.getByRole('button', { name: 'Export loop' }).click(),
  ]);
  const path = await download.path();
  const seconds = (Date.now() - started) / 1000;
  const { size } = await stat(path);

  await mkdir(OUT, { recursive: true });
  await download.saveAs(`${OUT}/${download.suggestedFilename()}`);
  const entries = readZip(new Uint8Array(await readFile(path)));
  expect(entries.filter((entry) => entry.name.endsWith('.png'))).toHaveLength(144);

  const result = {
    file: download.suggestedFilename(),
    frames: 144,
    seconds: Number(seconds.toFixed(1)),
    framesPerSecond: Number((144 / seconds).toFixed(2)),
    zipMB: Number((size / 1e6).toFixed(1)),
    perFrame: {
      drawMs: Number(parts.drawMs.toFixed(1)),
      pngMs: Number(parts.pngMs.toFixed(1)),
      pngKB: Number((parts.pngBytes / 1e3).toFixed(0)),
    },
  };
  await writeFile(`${OUT}/measure.json`, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result, null, 2));
});
