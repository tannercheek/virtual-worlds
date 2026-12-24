import { expect, test, type Page } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, LAKESIDE_LOOKS, LAKESIDE_SHOTS } from './area-moods';
import { openApp, watchForProblems } from './helpers';

/** Step 4.9: the lakeside overlook (PLAN Phase 4's tests for every area), and the lone figure. */

const DOWNTOWN_MODULE = '/tests/e2e/fixtures/downtown.ts';
const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
const PIXELS_MODULE = '/tests/e2e/fixtures/pixels.ts';
type FrameFixture = typeof import('./fixtures/downtown');
type WeatherFixture = typeof import('./fixtures/weather');
type Pixels = typeof import('./fixtures/pixels');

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

/* ---------------------------------------------------------------- the lone figure */

/** The frame from `view` with the lone figure off, then on: how many pixels he changes. */
function figureDifference(page: Page, view: Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>): Promise<number> {
  return page.evaluate(
    async ({ module, view }) => {
      const pixels = (await import(module)) as Pixels;
      const town = window.__town;
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      if (!town || !canvas) throw new Error('The app has no test hooks.');
      town.fly.setView(view);
      const draw = (figure: number) => {
        town.params.figure = figure;
        town.renderer.render(0.37, 0);
        return pixels.readPixels(canvas);
      };
      const off = draw(0);
      const on = draw(1);
      town.params.figure = 0;
      return pixels.compare(off, on).pixels;
    },
    { module: PIXELS_MODULE, view },
  );
}

test('the lone figure shows at the wall in the hero shot only when turned on, and never closer than 15 m', async ({ page }) => {
  expect(await page.evaluate(() => window.__town?.params.figure)).toBe(0);
  expect(await figureDifference(page, shot('lakeside-overlook-with-car'))).toBeGreaterThan(20);
  // From 8 m off, at the wall beside the viewer, he isn't drawn at all.
  expect(await figureDifference(page, shot('lakeside-lake-and-mountains'))).toBe(0);
  const near = { p: [42.4, 1.66, -320] as Shot['p'], yaw: 0, pitch: -0.1, fov: 55 };
  expect(await figureDifference(page, near)).toBe(0);
});

test('a saved view keeps the lone figure; a built-in shot turns him off again', async ({ page }) => {
  const figure = page.getByLabel('Lone figure');
  await page.locator('details[aria-label="Detail"] > summary').click();
  await expect(figure).toHaveValue('0');
  await page.getByLabel('Area', { exact: true }).selectOption('lakeside');
  await page.locator('[data-shot="lakeside-overlook-with-car"] .go').click();
  await figure.selectOption('1');
  await page.getByRole('button', { name: 'Save this view' }).click();
  await expect(page.locator('[data-shot="view-1"]')).toContainText('View 1');

  await page.locator('[data-shot="lakeside-lake-and-mountains"] .go').click();
  await expect(figure).toHaveValue('0');
  await page.locator('[data-shot="view-1"] .go').click();
  await expect(figure).toHaveValue('1');

  // And after a reload, from the browser's storage.
  await openApp(page);
  await page.locator('details[aria-label="Detail"] > summary').click();
  await page.getByLabel('Area', { exact: true }).selectOption('lakeside');
  await page.locator('[data-shot="view-1"] .go').click();
  await expect(page.getByLabel('Lone figure')).toHaveValue('1');
});
