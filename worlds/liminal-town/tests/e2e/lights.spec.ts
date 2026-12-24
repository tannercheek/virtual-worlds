import { expect, test } from '@playwright/test';
import { openApp, watchForProblems } from './helpers';

// Held in variables so TypeScript doesn't look for these dev-server addresses on disk.
const LIGHTS_MODULE = '/tests/e2e/fixtures/lights.ts';
const PIXELS_MODULE = '/tests/e2e/fixtures/pixels.ts';
const STREET_MODULE = '/tests/e2e/fixtures/lamp-street.ts';
type Lights = typeof import('./fixtures/lights');
type Pixels = typeof import('./fixtures/pixels');
type Street = typeof import('./fixtures/lamp-street');

// The town's flickering streetlight hangs over (22, −3), on the north side of main street.
// This point is on the pavement just north of it.
const FLICKERING_POOL = [22, 0.15, -4.3] as const;

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test('the ground under a lamp is at least 3× brighter than midway between two', async ({
  page,
}) => {
  const { under, midway } = await page.evaluate(async (module) => {
    const { measurePools } = (await import(module)) as Street;
    return measurePools();
  }, STREET_MODULE);

  expect(midway).toBeGreaterThan(0);
  expect(under).toBeGreaterThanOrEqual(3 * midway);
});

test('with flicker at maximum, the frame at t01 = 0 equals t01 = 1', async ({ page }) => {
  const result = await page.evaluate(
    async ({ lights, pixels, pool }) => {
      const { brightnessAt } = (await import(lights)) as Lights;
      const { compare, readPixels } = (await import(pixels)) as Pixels;
      const town = window.__town;
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      if (!town || !canvas) throw new Error('The app has no test hooks.');
      town.params.lampFlicker = 1;
      town.fly.setView({ p: [22, 5, 6], yaw: 0, pitch: Math.atan2(-5, 10), fov: 55 });

      // Frame 0 both times, so the grain is the same and only the loop position differs.
      const draw = (t01: number) => {
        town.renderer.render(t01, 0);
        return readPixels(canvas);
      };
      const start = draw(0);
      const end = draw(1);

      // The seam proves nothing if the lamp never flickers, so check that it does.
      const brightness = [...Array(144).keys()].map(
        (frame) => brightnessAt([pool], frame / 144)[0] ?? 0,
      );
      return {
        seam: compare(start, end),
        dimmest: Math.min(...brightness),
        brightest: Math.max(...brightness),
      };
    },
    { lights: LIGHTS_MODULE, pixels: PIXELS_MODULE, pool: FLICKERING_POOL },
  );

  expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
  expect(result.brightest - result.dimmest).toBeGreaterThan(10);
});
