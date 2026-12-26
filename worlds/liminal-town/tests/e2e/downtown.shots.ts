import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, LAUNDROMAT_SHOTS, NEW_DOWNTOWN_SHOTS } from './area-moods';
import { openApp } from './helpers';

const MAP_MODULE = '/tests/e2e/fixtures/map.ts';
const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type MapFixture = typeof import('./fixtures/map');
type WeatherFixture = typeof import('./fixtures/weather');

const shot = (id: string): Shot => {
  const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no built-in shot called ${id}.`);
  return found;
};

const save = (file: string, png: string) =>
  writeFileSync(`tests/artifacts/${file}`, Buffer.from(png.split(',')[1] ?? '', 'base64'));

/** Downtown from straight above, with a 10 m grid (step 4.1). */
test('downtown plan from above', async ({ page }) => {
  await openApp(page);
  const png = await page.evaluate(
    async (module) => ((await import(module)) as MapFixture).drawPlan({ x0: -100, x1: 100, z0: -50, z1: 50 }, 8),
    MAP_MODULE,
  );
  save('downtown-plan.png', png);
});

/** PLAN Phase 4: the area's shots in four moods. DESIGN §14's three must-haves come first. */
test('downtown contact sheet: shots × moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const shots = ['diner-booth', 'across-the-street', 'under-the-lamp', ...NEW_DOWNTOWN_SHOTS].map(shot);
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots, looks: AREA_MOODS },
  );
  save('downtown.png', png);
});

/** Step 7.7: the laundromat's three shots from inside, and the street's view of it. */
test('laundromat contact sheet: shots × moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: [...LAUNDROMAT_SHOTS, 'across-the-street'].map(shot), looks: AREA_MOODS },
  );
  save('laundromat.png', png);
});
