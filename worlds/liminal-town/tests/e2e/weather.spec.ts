import { expect, test } from '@playwright/test';
import { openApp, watchForProblems } from './helpers';
import { WEATHER_SHOTS } from './weather-shots';

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type WeatherFixture = typeof import('./fixtures/weather');

// Standing in the middle of the diner, between the booths and the counter.
const INSIDE_DINER = { p: [0, 1.5, 9] as [number, number, number], pitch: 0, fov: 62 };
// Yaw 0 looks north, out of the front window; π looks south, at the back wall.
const FACING_BACK_WALL = { ...INSIDE_DINER, yaw: Math.PI };
const FACING_WINDOW = { ...INSIDE_DINER, yaw: 0 };

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

for (const shot of WEATHER_SHOTS) {
  test(`${shot.name}: with rain, snow and wind at full, the frame at t01 = 0 equals t01 = 1`, async ({
    page,
  }) => {
    const result = await page.evaluate(
      async ({ module, shot }) => ((await import(module)) as WeatherFixture).weatherSeam(shot),
      { module: WEATHER_MODULE, shot },
    );
    expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
    // The seam proves nothing if nothing moves.
    expect(result.midway.pixels).toBeGreaterThan(500);
  });
}

test('no rain or snow falls inside the diner', async ({ page }) => {
  const compare = (view: typeof FACING_WINDOW) =>
    page.evaluate(
      async ({ module, view }) =>
        ((await import(module)) as WeatherFixture).withAndWithoutWeather(view),
      { module: WEATHER_MODULE, view },
    );
  // Facing the back wall, full rain and snow change nothing at all.
  expect(await compare(FACING_BACK_WALL)).toEqual({ pixels: 0, biggest: 0 });
  // From the same spot, the weather shows through the window, so it really is falling here.
  expect((await compare(FACING_WINDOW)).pixels).toBeGreaterThan(500);
});

test('rain and snow show outdoors', async ({ page }) => {
  const [lamp] = WEATHER_SHOTS.slice(1);
  if (!lamp) throw new Error('Missing shot.');
  const result = await page.evaluate(
    async ({ module, view }) =>
      ((await import(module)) as WeatherFixture).withAndWithoutWeather(view),
    { module: WEATHER_MODULE, view: lamp },
  );
  expect(result.pixels).toBeGreaterThan(2000);
});
