import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, GAS_STATION_SHOTS, GAS_STORE_SHOTS } from './area-moods';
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

/** The gas station from straight above, with a 10 m grid (step 4.2). */
test('gas station plan from above', async ({ page }) => {
  await openApp(page);
  const png = await page.evaluate(
    async (module) => ((await import(module)) as MapFixture).drawPlan({ x0: -180, x1: -120, z0: -2, z1: 50 }, 14),
    MAP_MODULE,
  );
  save('gas-station-plan.png', png);
});

/** PLAN Phase 4: the area's shots in four moods. */
test('gas station contact sheet: shots × moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: GAS_STATION_SHOTS.map(shot), looks: AREA_MOODS },
  );
  save('gas-station.png', png);
});

/** Step 7.8: the store's three shots from inside, and the views outside that now see into it. */
test('gas station store contact sheet: shots × moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  // Not a built-in: the front from the parking bays, to judge how the room glows from outside.
  const front: Shot = { ...shot('gas-store-window'), name: 'The front, from the bays', p: [-156, 1.6, 23], yaw: Math.PI, pitch: 0.02, fov: 60 };
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: [...GAS_STORE_SHOTS.map(shot), front, shot('gas-canopy-across-route-9')], looks: AREA_MOODS },
  );
  save('gas-store.png', png);
});
