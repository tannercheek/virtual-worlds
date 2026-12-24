import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, MOTEL_SHOTS } from './area-moods';
import { openApp, watchForProblems } from './helpers';

/** Step 4.3: the motel and its room (PLAN Phase 4's tests for every area). */

const DOWNTOWN_MODULE = '/tests/e2e/fixtures/downtown.ts';
const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type FrameFixture = typeof import('./fixtures/downtown');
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

for (const id of MOTEL_SHOTS) {
  test(`${shot(id).name} renders in all four moods, never black or blown out`, async ({ page }) => {
    for (const [mood, look] of Object.entries(AREA_MOODS)) {
      const stats = await page.evaluate(
        async ({ module, view, look }) => ((await import(module)) as FrameFixture).frameStats(view, look),
        { module: DOWNTOWN_MODULE, view: shot(id), look },
      );
      test.info().annotations.push({ type: mood, description: `mean ${stats.mean.toFixed(1)}, ${stats.drawCalls} calls` });
      expect(stats.mean, mood).toBeGreaterThan(10);
      expect(stats.mean, mood).toBeLessThan(200);
      // No new shot may be darker than the darkest approved prototype shot (see gas-station.spec).
      expect(stats.black, mood).toBeLessThan(0.12);
      expect(stats.white, mood).toBeLessThan(0.02);
      expect(stats.drawCalls, mood).toBeLessThan(400);
    }
  });
}

// The hero shot, with its flickering neon, and the room, with its flickering TV, in rain and wind.
for (const id of ['motel-vacancy-over-lot', 'motel-from-the-bed']) {
  test(`${shot(id).name}: with rain, snow and wind at full, the frame at t01 = 0 equals t01 = 1`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, view }) => ((await import(module)) as WeatherFixture).weatherSeam(view),
      { module: WEATHER_MODULE, view: shot(id) },
    );
    expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
    expect(result.midway.pixels).toBeGreaterThan(500);
  });
}

test('no rain or snow falls in the room or under the walk roof', async ({ page }) => {
  // In the room, looking at the TV and the back wall, away from the window.
  const room = { p: [-221, 1.4, -14.5] as [number, number, number], yaw: 1.9, pitch: -0.1, fov: 60 };
  // On the west walk, looking up at the underside of its roof.
  const walk = { p: [-219, 1.6, -24] as [number, number, number], yaw: 0, pitch: 1.3, fov: 50 };
  for (const view of [room, walk]) {
    const result = await page.evaluate(
      async ({ module, view }) => ((await import(module)) as WeatherFixture).withAndWithoutWeather(view),
      { module: WEATHER_MODULE, view },
    );
    expect(result).toEqual({ pixels: 0, biggest: 0 });
  }
});
