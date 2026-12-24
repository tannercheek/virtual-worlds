import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const PIXELS_MODULE = '/tests/e2e/fixtures/pixels.ts';
type Pixels = typeof import('./fixtures/pixels');

const DOWNTOWN = (builtinShots as Shot[]).filter((shot) => shot.area === 'downtown');

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

/** How many meshes and lights the clutter layer holds at each setting. */
async function layerAt(page: import('@playwright/test').Page, clutter: number) {
  return page.evaluate((clutter) => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    town.params.clutter = clutter;
    town.renderer.render(0, 0);
    let meshes = 0;
    town.scene.getObjectByName('clutter')?.traverse((object) => {
      if ('isMesh' in object) meshes++;
    });
    return { meshes, lights: town.lights.lights.length };
  }, clutter);
}

test('the clutter layer is empty at 0, fills in as clutter rises, and empties again', async ({ page }) => {
  const zero = await layerAt(page, 0);
  const some = await layerAt(page, 0.6);
  const full = await layerAt(page, 1);
  const again = await layerAt(page, 0);
  expect(zero.meshes).toBe(0);
  expect(some.meshes).toBeGreaterThan(0);
  expect(full.meshes).toBeGreaterThanOrEqual(some.meshes);
  // The phone booth brings its light, and takes it away again.
  expect(some.lights).toBe(zero.lights + 1);
  expect(again).toEqual(zero);
});

test('the Clutter slider in the Detail section changes the picture', async ({ page }) => {
  await page.locator('details[aria-label="Detail"] > summary').click();
  const slider = page.getByLabel('Clutter density');
  await expect(slider).toBeVisible();
  await expect(slider).toHaveValue('0.6');
  const shot = DOWNTOWN.find((candidate) => candidate.id === 'down-the-road');
  const draw = () =>
    page.evaluate(
      async ({ module, shot }) => {
        const town = window.__town;
        const canvas = document.querySelector<HTMLCanvasElement>('#screen');
        if (!town || !canvas) throw new Error('The app has no test hooks.');
        town.fly.setView(shot as Shot);
        town.renderer.render(0, 0);
        return Array.from((await import(module) as Pixels).readPixels(canvas));
      },
      { module: PIXELS_MODULE, shot },
    );
  const before = await draw();
  await slider.fill('0');
  const after = await draw();
  expect(after).not.toEqual(before);
});

// Decals that share a plane with what's under them shimmer from frame to frame. With nothing
// else moving (no wind, flicker, grain, weather or sign glow), two frames in a row must match.
for (const shot of DOWNTOWN) {
  test(`${shot.name}: full clutter is steady from one frame to the next`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, shot }) => {
        const { compare, readPixels } = (await import(module)) as Pixels;
        const town = window.__town;
        const canvas = document.querySelector<HTMLCanvasElement>('#screen');
        if (!town || !canvas) throw new Error('The app has no test hooks.');
        Object.assign(town.params, {
          clutter: 1,
          wind: 0,
          lampFlicker: 0,
          interiorFlicker: 0,
          grain: 0,
          signs: 0,
          rain: 0,
          snow: 0,
          wet: 0.6,
        });
        town.renderer.post.apply(town.params);
        town.fly.setView(shot);
        // Frames 3 and 4 of the 6 s loop at 24 fps: the traffic signal is on for both.
        const frame = (i: number) => {
          town.renderer.render(i / 144, i);
          return readPixels(canvas);
        };
        return compare(frame(3), frame(4));
      },
      { module: PIXELS_MODULE, shot },
    );
    expect(result.pixels).toBe(0);
  });
}

test('puddles show only when the streets are wet', async ({ page }) => {
  const puddles = (wet: number) =>
    page.evaluate((wet) => {
      const town = window.__town;
      if (!town) throw new Error('The app has no test hooks.');
      Object.assign(town.params, { clutter: 1, wet });
      town.renderer.render(0, 0);
      const shown: boolean[] = [];
      town.scene.getObjectByName('clutter')?.traverse((object) => {
        const material = (object as { material?: { visible: boolean; uniforms?: { uWetable?: { value: number } } } }).material;
        // Puddles are the only surfaces wetter than wet.
        if ((material?.uniforms?.uWetable?.value ?? 0) > 1) shown.push(material?.visible ?? false);
      });
      return shown;
    }, wet);
  const dry = await puddles(0);
  const wet = await puddles(0.85);
  expect(dry.length).toBeGreaterThan(0);
  expect(dry.every((visible) => !visible)).toBe(true);
  expect(wet.every((visible) => visible)).toBe(true);
});
