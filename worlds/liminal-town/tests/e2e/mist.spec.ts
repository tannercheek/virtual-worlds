import { expect, test } from '@playwright/test';
import { openApp, watchForProblems } from './helpers';
import { WEATHER_SHOTS } from './weather-shots';

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const MIST_MODULE = '/tests/e2e/fixtures/mist.ts';
type MistFixture = typeof import('./fixtures/mist');

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

for (const shot of WEATHER_SHOTS) {
  test(`${shot.name}: with mist, rain and wind at full, the frame at t01 = 0 equals t01 = 1`, async ({
    page,
  }) => {
    const result = await page.evaluate(
      async ({ module, shot }) => ((await import(module)) as MistFixture).mistSeam(shot),
      { module: MIST_MODULE, shot },
    );
    expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
    expect(result.midway.pixels).toBeGreaterThan(500);
  });
}

test('with no mist the picture is unchanged, and mist and its height change it', async ({ page }) => {
  // Down the road: low, long ground, where mist shows most.
  const road = WEATHER_SHOTS[2];
  if (!road) throw new Error('Missing shot.');
  const result = await page.evaluate(
    async ({ module, view }) => ((await import(module)) as MistFixture).mistEffects(view),
    { module: MIST_MODULE, view: road },
  );
  // With mist 0 the height slider can't change a single pixel (so the old picture is kept).
  expect(result.heightWithoutMist).toEqual({ pixels: 0, biggest: 0 });
  expect(result.mistOn.pixels).toBeGreaterThan(2000);
  expect(result.heightWithMist.pixels).toBeGreaterThan(500);
});
