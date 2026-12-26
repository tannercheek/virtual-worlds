import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, SCHOOL_HALL_SHOTS, SCHOOL_SHOTS } from './area-moods';
import { openApp, watchForProblems } from './helpers';

/** Steps 4.7 and 7.9: the school and its hallway (PLAN Phase 4's tests for every area). */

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

for (const id of [...SCHOOL_SHOTS, ...SCHOOL_HALL_SHOTS]) {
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

// The hero shot, with the lot's swaying trees, the bus shelter with its dry roof, and the four
// from inside, in rain, snow and wind.
for (const id of ['school-empty-lot-and-flagpole', 'school-bus-shelter-on-elm', ...SCHOOL_HALL_SHOTS]) {
  test(`${shot(id).name}: with rain, snow and wind at full, the frame at t01 = 0 equals t01 = 1`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, view }) => ((await import(module)) as WeatherFixture).weatherSeam(view),
      { module: WEATHER_MODULE, view: shot(id) },
    );
    expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
    expect(result.midway.pixels).toBeGreaterThan(500);
  });
}

test('no rain or snow falls inside, and it does outside the windows', async ({ page }) => {
  const changed = (p: [number, number, number], yaw: number, fov = 50) =>
    page.evaluate(
      async ({ module, view }) => ((await import(module)) as WeatherFixture).withAndWithoutWeather(view),
      { module: WEATHER_MODULE, view: { p, yaw, pitch: 0, fov } },
    );
  // East along the corridor, north across the lobby, and at the classroom's board: walls only.
  for (const [p, yaw] of [[[13, 1.5, 55.5], -Math.PI / 2], [[8, 1.5, 61], 0], [[-2.5, 1.5, 59.6], Math.PI / 2]] as [[number, number, number], number][]) {
    expect(await changed(p, yaw, 40), p.join()).toEqual({ pixels: 0, biggest: 0 });
  }
  // Out through the front doors, the classroom's windows and the corridor's end one.
  for (const [p, yaw] of [[[8, 1.5, 60], Math.PI], [[-2, 1.7, 58], Math.PI], [[-11, 1.7, 55.5], Math.PI / 2]] as [[number, number, number], number][]) {
    expect((await changed(p, yaw)).pixels, p.join()).toBeGreaterThan(300);
  }
});

test('the hallway is drawn, and lit, only from where it can be seen', async ({ page }) => {
  const seen = await page.evaluate(() => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    const hall = town.scene.getObjectByName('buildSchoolHall');
    if (!hall) throw new Error('There is no hallway.');
    const from = (p: [number, number, number]) => {
      town.fly.setView({ p, yaw: 0, pitch: 0, fov: 50 });
      town.drawAt(0);
      return hall.visible;
    };
    return {
      inside: from([20, 1.6, 55.5]),
      lot: from([-10, 1.6, 79]),
      field: from([10, 1.6, 120]),
      behind: from([8, 1.6, 45]),
      mainSt: from([8, 1.6, 0]),
      highOverTown: from([0, 40, -60]),
    };
  });
  expect(seen).toEqual({ inside: true, lot: true, field: true, behind: false, mainSt: false, highOverTown: false });
});
