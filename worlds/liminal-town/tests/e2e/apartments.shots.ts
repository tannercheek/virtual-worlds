import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, APARTMENT_SHOTS } from './area-moods';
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

/** The apartment blocks from straight above, with a 10 m grid (step 4.4). */
test('apartments plan from above', async ({ page }) => {
  await openApp(page);
  const png = await page.evaluate(
    async (module) => ((await import(module)) as MapFixture).drawPlan({ x0: -114, x1: -38, z0: -154, z1: -56 }, 10),
    MAP_MODULE,
  );
  save('apartments-plan.png', png);
});

/** PLAN Phase 4: the area's shots in four moods. */
test('apartments contact sheet: shots × moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: APARTMENT_SHOTS.map(shot), looks: AREA_MOODS },
  );
  save('apartments.png', png);
});
