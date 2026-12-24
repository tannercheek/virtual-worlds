import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';

const WATER_MODULE = '/tests/e2e/fixtures/water.ts';
type WaterFixture = typeof import('./fixtures/water');

const mood = (id: string) => (JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood).values;
const shot = (id: string) => {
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

for (const id of ['water-check-pond', 'water-check-low', 'water-check-lake']) {
  test(`${id}: with rain and wind at full over the water, the frame at t01 = 0 equals t01 = 1`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, view }) => ((await import(module)) as WaterFixture).waterSeam(view),
      { module: WATER_MODULE, view: shot(id) },
    );
    expect(result.water).toBeGreaterThan(5000);
    expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
    expect(result.midway.pixels).toBeGreaterThan(50);
  });
}

for (const [moodId, id] of [
  ['sodium-night', 'water-check-pond'],
  ['rain-late', 'water-check-pond'],
  ['sodium-night', 'water-check-low'],
  ['sodium-night', 'water-check-lake'],
] as const) {
  test(`${moodId}, ${id}: the water stays dark, with no blown highlights`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, view, look }) => ((await import(module)) as WaterFixture).waterLight(view, look),
      { module: WATER_MODULE, view: shot(id), look: mood(moodId) },
    );
    expect(result.pixels).toBeGreaterThan(5000);
    // Dark on average, with the lamps' streaks well short of white.
    expect(result.mean).toBeLessThan(40);
    expect(result.brightest).toBeLessThan(200);
    expect(result.blown).toBeLessThan(0.01);
  });
}
