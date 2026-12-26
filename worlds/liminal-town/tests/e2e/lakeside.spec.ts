import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, LAKESIDE_LOOKS, LAKESIDE_SHOTS } from './area-moods';
import { openApp, watchForProblems } from './helpers';

/** Step 4.9: the lakeside overlook (PLAN Phase 4's tests for every area). The person is in person.spec.ts. */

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

for (const id of LAKESIDE_SHOTS) {
  test(`${shot(id).name} renders in all four moods and its own two, never black or blown out`, async ({ page }) => {
    for (const [mood, look] of Object.entries({ ...AREA_MOODS, ...LAKESIDE_LOOKS })) {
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

// The hero, with the rain on the pad and the puddles, and the road, with its swaying pines.
for (const id of ['lakeside-overlook-with-car', 'lakeside-lake-rd-through-pines']) {
  test(`${shot(id).name}: with rain, snow and wind at full, the frame at t01 = 0 equals t01 = 1`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, view }) => ((await import(module)) as WeatherFixture).weatherSeam(view),
      { module: WEATHER_MODULE, view: shot(id) },
    );
    expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
    expect(result.midway.pixels).toBeGreaterThan(500);
  });
}
