import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, GAS_STATION_SHOTS } from './area-moods';
import { openApp, watchForProblems } from './helpers';

/** Step 4.2: the gas station (PLAN Phase 4's tests for every area). */

const DOWNTOWN_MODULE = '/tests/e2e/fixtures/downtown.ts';
const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type GasFixture = typeof import('./fixtures/downtown');
type WeatherFixture = typeof import('./fixtures/weather');

const shot = (id: string): Shot => {
  const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no built-in shot called ${id}.`);
  return found;
};

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

for (const id of GAS_STATION_SHOTS) {
  test(`${shot(id).name} renders in all four moods, never black or blown out`, async ({ page }) => {
    for (const [mood, look] of Object.entries(AREA_MOODS)) {
      const stats = await page.evaluate(
        async ({ module, view, look }) => ((await import(module)) as GasFixture).frameStats(view, look),
        { module: DOWNTOWN_MODULE, view: shot(id), look },
      );
      test.info().annotations.push({ type: mood, description: `mean ${stats.mean.toFixed(1)}, ${stats.drawCalls} calls` });
      expect(stats.mean, mood).toBeGreaterThan(10);
      expect(stats.mean, mood).toBeLessThan(200);
      // Sodium night lifts no blacks (D38). Its darkest approved prototype shot, Intersection,
      // is 11.6 % pure black, so no new shot may be darker than that.
      expect(stats.black, mood).toBeLessThan(0.12);
      expect(stats.white, mood).toBeLessThan(0.02);
      expect(stats.drawCalls, mood).toBeLessThan(400);
    }
  });
}

// The hero shot, with its flickering tube, in rain and wind.
test('Canopy from across Route 9: with rain, snow and wind at full, the frame at t01 = 0 equals t01 = 1', async ({ page }) => {
  const result = await page.evaluate(
    async ({ module, view }) => ((await import(module)) as WeatherFixture).weatherSeam(view),
    { module: WEATHER_MODULE, view: shot('gas-canopy-across-route-9') },
  );
  expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
  expect(result.midway.pixels).toBeGreaterThan(500);
});

test('no rain or snow falls under the canopy', async ({ page }) => {
  // Standing between the pump rows, looking at the roof's underside.
  const under = { p: [-150, 1.6, 17] as [number, number, number], yaw: 0, pitch: 1.3, fov: 50 };
  const result = await page.evaluate(
    async ({ module, view }) => ((await import(module)) as WeatherFixture).withAndWithoutWeather(view),
    { module: WEATHER_MODULE, view: under },
  );
  expect(result).toEqual({ pixels: 0, biggest: 0 });
});
