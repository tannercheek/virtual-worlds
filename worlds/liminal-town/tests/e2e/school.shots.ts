import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { AREA_MOODS, SCHOOL_HALL_SHOTS, SCHOOL_SHOTS } from './area-moods';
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

/** The school from straight above, with a 10 m grid (step 4.7). */
test('school plan from above', async ({ page }) => {
  await openApp(page);
  const png = await page.evaluate(
    async (module) => ((await import(module)) as MapFixture).drawPlan({ x0: -35, x1: 53, z0: 42, z1: 133 }, 8),
    MAP_MODULE,
  );
  save('school-plan.png', png);
});

/** PLAN Phase 4: the area's shots in four moods. */
test('school contact sheet: shots × moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: SCHOOL_SHOTS.map(shot), looks: AREA_MOODS },
  );
  save('school.png', png);
});

/** Step 7.9: the four shots from inside, and the views outside that now see in through the doors. */
test('school hallway contact sheet: shots × moods', async ({ page }) => {
  test.setTimeout(300_000);
  await openApp(page);
  // Not a built-in: the entrance from the plaza, to judge how the lobby glows from outside.
  const front: Shot = { ...shot('school-front-doors'), name: 'The entrance, from the lot', p: [8, 1.6, 74], yaw: 0, pitch: 0.04, fov: 50 };
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: [...SCHOOL_HALL_SHOTS.map(shot), front, shot('school-empty-lot-and-flagpole')], looks: AREA_MOODS },
  );
  save('school-hall.png', png);
});
