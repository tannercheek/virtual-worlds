import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, GAS_STATION_SHOTS, GAS_STORE_SHOTS } from './area-moods';
import { openApp, watchForProblems } from './helpers';

/** Steps 4.2 and 7.8: the gas station and its store (PLAN Phase 4's tests for every area). */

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

for (const id of [...GAS_STATION_SHOTS, ...GAS_STORE_SHOTS]) {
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

// The hero shot, with its flickering tube, in rain and wind, and the store, with its own.
for (const id of ['gas-canopy-across-route-9', ...GAS_STORE_SHOTS]) {
  test(`${shot(id).name}: with rain, snow and wind at full, the frame at t01 = 0 equals t01 = 1`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, view }) => ((await import(module)) as WeatherFixture).weatherSeam(view),
      { module: WEATHER_MODULE, view: shot(id) },
    );
    expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
    expect(result.midway.pixels).toBeGreaterThan(500);
  });
}

test('no rain or snow falls under the canopy', async ({ page }) => {
  // Standing between the pump rows, looking at the roof's underside.
  const under = { p: [-150, 1.6, 17] as [number, number, number], yaw: 0, pitch: 1.3, fov: 50 };
  const result = await page.evaluate(
    async ({ module, view }) => ((await import(module)) as WeatherFixture).withAndWithoutWeather(view),
    { module: WEATHER_MODULE, view: under },
  );
  expect(result).toEqual({ pixels: 0, biggest: 0 });
});

test('no rain or snow falls inside the store', async ({ page }) => {
  // Standing in the middle aisle: south is the coolers, north the window.
  const inside = { p: [-159.9, 1.5, 33.5] as [number, number, number], pitch: 0, fov: 60 };
  const compare = (yaw: number) =>
    page.evaluate(
      async ({ module, view }) => ((await import(module)) as WeatherFixture).withAndWithoutWeather(view),
      { module: WEATHER_MODULE, view: { ...inside, yaw } },
    );
  expect(await compare(Math.PI)).toEqual({ pixels: 0, biggest: 0 });
  expect((await compare(0)).pixels).toBeGreaterThan(500);
});

test('the rooms seen from the street fade whole, Christmas pieces and all', async ({ page }) => {
  // From across Route 9, outside all of them. One thing left out would float in the fog (D75, D76).
  const shares = await page.evaluate((view) => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    town.fly.setView(view);
    town.params.holiday = 'christmas';
    town.params.clutter = 1;
    town.drawAt(0);
    const found: Record<string, number[]> = {};
    town.scene.traverse((object) => {
      const { material } = object as { material?: unknown };
      for (const one of [material].flat() as { uniforms?: Record<string, { value: number }> }[]) {
        if (one?.uniforms?.uInterior?.value !== 1 || !one.uniforms.uIntFog) continue;
        let area = object.parent;
        while (area && !/^(build|holiday-|clutter|forestClutter)/.test(area.name)) area = area.parent;
        (found[area?.name ?? 'nowhere'] ??= []).push(one.uniforms.uIntFog.value);
      }
    });
    return Object.fromEntries(Object.entries(found).map(([area, all]) => [area, [...new Set(all)]]));
  }, shot('gas-canopy-across-route-9'));
  const faded = ['buildGasStation', 'buildDiner', 'buildDowntownAndSchool', 'buildMotel', 'holiday-downtown', 'holiday-diner', 'holiday-motel-room'];
  for (const area of faded) expect(shares[area], area).toEqual([0.45]);
  // The school's rooms fade further (D77).
  expect(shares.buildSchoolHall).toEqual([0.7]);
  // The flat upstairs is shut inside its block, so nobody sees it from outside.
  for (const [area, found] of Object.entries(shares)) if (![...faded, 'buildSchoolHall'].includes(area)) expect(found, area).toEqual([0.22]);
});
