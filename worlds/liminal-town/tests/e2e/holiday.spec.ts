import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';
import { ROAD_VIEWS } from './road-views';

/** PLAN steps 6.1 and 6.2: Christmas costs nothing while it's off, loops, and stays cheap to draw. */
const HOLIDAY_MODULE = '/tests/e2e/fixtures/holiday.ts';
const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type HolidayFixture = typeof import('./fixtures/holiday');
type WeatherFixture = typeof import('./fixtures/weather');

const shots = builtinShots as Shot[];
const shot = (id: string): Shot => {
  const found = [...shots, ...ROAD_VIEWS].find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no view called ${id}.`);
  return found;
};

/** Step 6.2's three rooms. Each is drawn with Christmas on, with no errors, in the test of every shot. */
const ROOMS = ['diner-booth', 'motel-from-the-bed', 'apartments-crt-desk'];

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test('with Holiday off every built-in shot is the town without a holiday, before Christmas and after it', async ({ page }) => {
  test.slow();
  const seen: string[] = [];
  for (const view of shots) {
    const result = await page.evaluate(
      async ({ module, view }) => ((await import(module)) as HolidayFixture).offIsUntouched(view),
      { module: HOLIDAY_MODULE, view },
    );
    expect(result.built, view.id).toBe(0);
    expect(result.withoutLayer.pixels, view.id).toBe(0);
    expect(result.afterChristmas.pixels, view.id).toBe(0);
    expect(result.countsMatch, view.id).toBe(true);
    if (result.christmas.pixels > 0) seen.push(view.id);
  }
  console.log(`Christmas shows in ${seen.length} of ${shots.length} built-in shots`);
  // The six streets and three rooms the contact sheets show must be among them.
  expect(seen).toEqual(expect.arrayContaining(['across-the-street', 'under-the-lamp', 'motel-vacancy-over-lot', 'suburbs-end-of-the-cul-de-sac', 'apartments-playground', 'gas-canopy-across-route-9', ...ROOMS]));
});

for (const id of ['across-the-street', 'suburbs-end-of-the-cul-de-sac', 'gas-canopy-across-route-9']) {
  test(`${shot(id).name}: Christmas loops without a seam in wind and snow`, async ({ page }) => {
    const { seam, midway } = await page.evaluate(
      async ({ module, view }) => {
        const town = window.__town;
        if (!town) throw new Error('The app has no test hooks.');
        Object.assign(town.params, { holiday: 'christmas', clutter: 1 });
        return ((await import(module)) as WeatherFixture).weatherSeam(view);
      },
      { module: WEATHER_MODULE, view: shot(id) },
    );
    expect(seam.pixels).toBe(0);
    expect(midway.pixels).toBeGreaterThan(0);
  });
}

test('Diner booth: Christmas loops without a seam in the rain, its tube flickering', async ({ page }) => {
  const { seam, midway } = await page.evaluate(
    async ({ module, view }) => {
      const town = window.__town;
      if (!town) throw new Error('The app has no test hooks.');
      Object.assign(town.params, { holiday: 'christmas', clutter: 1, interiorFlicker: 1 });
      return ((await import(module)) as WeatherFixture).weatherSeam(view);
    },
    { module: WEATHER_MODULE, view: shot('diner-booth') },
  );
  expect(seam.pixels).toBe(0);
  expect(midway.pixels).toBeGreaterThan(0);
});

test('under 400 draw calls from every built-in shot and from high over the forest, at Christmas and clutter 1', async ({ page }) => {
  const views = [...shots, shot('high-forest')];
  const stats = await page.evaluate((views) => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    Object.assign(town.params, { holiday: 'christmas', clutter: 1, rain: 1, snow: 1, wind: 1, wet: 1, snowCover: 0.6 });
    return views.map((view) => {
      town.fly.setView(view);
      town.renderer.render(0, 0);
      return { id: view.id, calls: town.renderer.stats.calls, triangles: town.renderer.stats.triangles };
    });
  }, views);
  const most = stats.reduce((a, b) => (b.calls > a.calls ? b : a));
  console.log(`most: ${most.id} with ${most.calls} draw calls`);
  for (const { id, calls, triangles } of stats) {
    expect(calls, id).toBeLessThan(400);
    expect(triangles, id).toBeLessThan(400_000);
  }
});

test('the Holiday setting is in Detail, its lights slider is in Lights, and a mood changes neither', async ({ page }) => {
  await page.locator('summary', { hasText: 'Detail' }).click();
  await page.locator('#p-holiday').selectOption('christmas');
  await expect.poll(() => page.evaluate(() => window.__town?.scene.getObjectByName('holiday')?.children.length)).toBeGreaterThan(3);
  await page.evaluate(() => {
    const slider = document.querySelector<HTMLInputElement>('#p-holidayLights');
    if (!slider) throw new Error('There is no Holiday lights slider.');
    slider.value = '0.5';
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.locator('#p-mood').selectOption('cold-snow');
  const kept = await page.evaluate(() => ({ holiday: window.__town?.params.holiday, lights: window.__town?.params.holidayLights }));
  expect(kept).toEqual({ holiday: 'christmas', lights: 0.5 });
});
