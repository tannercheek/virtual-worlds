import { expect, test } from '@playwright/test';
import { PROTOTYPE_MATERIAL, PROTOTYPE_TEXTURES } from '../prototype';
import { openApp, watchForProblems } from './helpers';

// Held in variables so TypeScript doesn't look for these dev-server addresses on disk.
const PSX_MODULE = '/tests/e2e/fixtures/psx.ts';
const PIXELS_MODULE = '/tests/e2e/fixtures/pixels.ts';
type Psx = typeof import('./fixtures/psx');
type Pixels = typeof import('./fixtures/pixels');

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test('wobble and texture warp each change the test scene, and it redraws identically', async ({
  page,
}) => {
  const result = await page.evaluate(async (module) => {
    const { compare, readPixels } = (await import(module)) as Pixels;
    const canvas = document.querySelector<HTMLCanvasElement>('#screen');
    const town = window.__town;
    if (!canvas || !town) throw new Error("The app isn't running.");

    const draw = (snap: number, affine: number) => {
      town.psxGlobals.uSnap.value = snap;
      town.psxGlobals.uAffine.value = affine;
      town.renderer.render(0, 0);
      return readPixels(canvas);
    };
    const changed = (a: Uint8Array, b: Uint8Array) => compare(a, b).pixels;

    const neither = draw(0, 0);
    return {
      colors: new Set(new Uint32Array(neither.buffer)).size,
      neitherAgain: changed(neither, draw(0, 0)),
      bothAgain: changed(draw(1, 0.6), draw(1, 0.6)),
      wobble: changed(neither, draw(1, 0)),
      warp: changed(neither, draw(0, 0.6)),
    };
  }, PIXELS_MODULE);

  expect(result.colors).toBeGreaterThan(50);
  expect(result.neitherAgain).toBe(0);
  expect(result.bothAgain).toBe(0);
  expect(result.wobble).toBeGreaterThan(500);
  expect(result.warp).toBeGreaterThan(500);
});

test('wobble follows the render size', async ({ page }) => {
  const sizes = await page.evaluate(() => {
    const town = window.__town;
    if (!town) throw new Error("The app isn't running.");
    return ([216, 540] as const).map((height) => {
      town.renderer.setRenderHeight(height);
      town.renderer.render(0.25, 0);
      return [...town.psxGlobals.uRes.value.toArray(), town.psxGlobals.uT.value];
    });
  });
  expect(sizes).toEqual([
    [384, 216, 0.25],
    [960, 540, 0.25],
  ]);
});

test('every material option draws the same picture as the prototype', async ({ page }) => {
  const results = await page.evaluate(
    async ({ module, code }) => {
      const { compareWithPrototype } = (await import(module)) as Psx;
      return compareWithPrototype(code);
    },
    { module: PSX_MODULE, code: PROTOTYPE_TEXTURES + PROTOTYPE_MATERIAL },
  );

  expect(results).toHaveLength(11);
  for (const { name, pixels, biggest, colors, changed } of results) {
    // Without these two checks, blank pictures or options that do nothing would still match.
    expect(colors, `${name}: colours`).toBeGreaterThan(50);
    if (name !== 'plain') expect(changed, `${name}: effect`).toBeGreaterThan(500);
    expect({ name, pixels, biggest }).toEqual({ name, pixels: 0, biggest: 0 });
  }
});

test('swaying leaves end the loop exactly where they started', async ({ page }) => {
  const result = await page.evaluate(
    async ({ psx, pixels }) => {
      const { createSwayingLeaves } = (await import(psx)) as Psx;
      const { compare } = (await import(pixels)) as Pixels;
      const draw = createSwayingLeaves();
      const start = draw(0);
      return {
        end: compare(start, draw(1)).pixels,
        midpoint: compare(start, draw(0.5)).pixels,
        partway: compare(start, draw(0.1)).pixels,
      };
    },
    { psx: PSX_MODULE, pixels: PIXELS_MODULE },
  );
  expect(result.end).toBe(0);
  expect(result.midpoint).toBeGreaterThan(100);
  expect(result.partway).toBeGreaterThan(100);
});
