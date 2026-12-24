import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, FOREST_SHOTS } from './area-moods';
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

/** The trail and the cut's first stretch from straight above, with a 10 m grid (step 4.8). */
test('forest plan from above', async ({ page }) => {
  await openApp(page);
  const png = await page.evaluate(
    async (module) => ((await import(module)) as MapFixture).drawPlan({ x0: -36, x1: 130, z0: -234, z1: -146 }, 6),
    MAP_MODULE,
  );
  save('forest-plan.png', png);
});

/** PLAN Phase 4: the area's shots in four moods. */
test('forest contact sheet: shots × moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: FOREST_SHOTS.map(shot), looks: AREA_MOODS },
  );
  save('forest.png', png);
});
