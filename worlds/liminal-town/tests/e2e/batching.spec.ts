import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';

/** SPEC §8: draw calls and triangles from any shot, after batching. */
const MOST_DRAW_CALLS = 400;
const MOST_TRIANGLES = 400_000;

/** What costs the most to draw: every bit of clutter, puddles, rain and snow (step 5.2). */
const HEAVIEST = { clutter: 1, rain: 1, snow: 1, wind: 1, wet: 1, snowCover: 0.6 };

/**
 * Views with so little in them that merging can't save a call. From right behind the overlook's
 * wall (step 4.9), only its wall and viewer are in view, and the overlook merged as one piece
 * (D54) costs a few calls more than those few pieces alone: 25 against 18, far under SPEC §8.
 */
const NOTHING_TO_MERGE = ['water-check-lake'];

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const BATCHING_MODULE = '/tests/e2e/fixtures/batching.ts';
type Batching = typeof import('./fixtures/batching');

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

for (const shot of builtinShots as Shot[]) {
  test(`${shot.name} draws in under ${MOST_DRAW_CALLS} calls and 400k triangles, at full clutter in rain and snow`, async ({ page }) => {
    const stats = await page.evaluate(
      ({ shot, heaviest }) => {
        const town = window.__town;
        if (!town) throw new Error('The app has no test hooks.');
        Object.assign(town.params, heaviest);
        town.fly.setView(shot);
        town.renderer.render(0, 0);
        return { ...town.renderer.stats };
      },
      { shot, heaviest: HEAVIEST },
    );
    test.info().annotations.push({
      type: 'draw calls / triangles',
      description: `${stats.calls} / ${stats.triangles}`,
    });
    console.log(`${shot.id}: ${stats.calls} draw calls, ${stats.triangles} triangles`);
    expect(stats.calls).toBeGreaterThan(0);
    expect(stats.calls).toBeLessThan(MOST_DRAW_CALLS);
    expect(stats.triangles).toBeLessThan(MOST_TRIANGLES);
  });
}

// Merging is only a speed-up: the picture must come out the same, in the weather that moves
// the most (wind bends the trees, rain wets the roads, snow settles on top).
for (const shot of builtinShots as Shot[]) {
  test(`${shot.name} looks the same merged or not, in wind, rain and snow`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, shot }) => {
        const { compareBatching } = (await import(module)) as Batching;
        const town = window.__town;
        if (!town) throw new Error('The app has no test hooks.');
        Object.assign(town.params, { wind: 1, rain: 1, snow: 1, wet: 1, snowCover: 0.6 });
        return compareBatching(shot, 0.37);
      },
      { module: BATCHING_MODULE, shot },
    );
    console.log(`${shot.id}: ${result.pixels} pixels differ, biggest ${result.biggest}/255; ` +
      `${result.calls.unbatched} -> ${result.calls.batched} draw calls`);
    // Over open water there may be nothing to merge.
    if (NOTHING_TO_MERGE.includes(shot.id)) expect(result.calls.batched).toBeLessThan(40);
    else expect(result.calls.batched).toBeLessThan(result.calls.unbatched);
    // Baked positions round slightly differently from the card's own maths, which can nudge
    // a pixel or two across a dither step, or, on a turned box's edge against dark water, a
    // single pixel or two across the edge. Anything more would be a real difference.
    expect(result.pixels).toBeLessThanOrEqual(20);
    if (result.pixels > 2) expect(result.biggest).toBeLessThanOrEqual(16);
  });
}

test('F shows and hides the performance readout, with the numbers the renderer reports', async ({
  page,
}) => {
  const hud = page.locator('#hud');
  await expect(hud).toBeHidden();
  await page.keyboard.press('f');
  await expect(hud).toBeVisible();
  const stats = await page.evaluate(() => ({ ...window.__town?.renderer.stats }));
  await expect(hud).toContainText('fps');
  await expect(hud).toContainText('draw calls');
  await expect(hud).toContainText('triangles');
  await expect(hud).toContainText('outdoor lights');
  // The numbers are the renderer's own, as of the last frame it drew.
  const text = (await hud.textContent()) ?? '';
  const shown = Number(/(\d+) draw calls/.exec(text)?.[1]);
  expect(shown).toBe(stats.calls);
  // It's DOM text over the picture, so it's off when the panels are hidden.
  await page.keyboard.press('h');
  await expect(hud).toBeHidden();
  await page.keyboard.press('h');
  await expect(hud).toBeVisible();
  await page.keyboard.press('f');
  await expect(hud).toBeHidden();
});

test('F does nothing while typing in a box', async ({ page }) => {
  await page.getByText('Paste settings').click();
  await page.getByLabel('Settings to paste').fill('');
  await page.keyboard.press('f');
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.getByLabel('Settings to paste')).toHaveValue('f');
});
