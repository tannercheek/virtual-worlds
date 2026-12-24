import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, LAKESIDE_LOOKS, LAKESIDE_SHOTS } from './area-moods';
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

/** The overlook's plot from straight above, with a 10 m grid (step 4.9). */
test('lakeside plan from above', async ({ page }) => {
  await openApp(page);
  const png = await page.evaluate(
    async (module) => ((await import(module)) as MapFixture).drawPlan({ x0: -42, x1: 122, z0: -338, z1: -226 }, 6),
    MAP_MODULE,
  );
  save('lakeside-plan.png', png);
});

/** PLAN Phase 4: the area's shots in four moods. */
test('lakeside contact sheet: shots × moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: LAKESIDE_SHOTS.map(shot), looks: AREA_MOODS },
  );
  save('lakeside.png', png);
});

/** The lone figure (DESIGN §11), off and on, in the overlook's own leaning moods. */
test('lakeside lone figure: off and on', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const looks = Object.fromEntries(
    Object.entries(LAKESIDE_LOOKS).flatMap(([name, look]) => [
      [`${name}, figure off`, { ...look, figure: 0 }],
      [`${name}, figure on`, { ...look, figure: 1 }],
    ]),
  );
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: [shot('lakeside-overlook-with-car')], looks },
  );
  save('lakeside-figure.png', png);
});
