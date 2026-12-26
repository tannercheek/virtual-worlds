import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import type { Params } from '../../src/state/params';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import coldSnow from '../../presets/moods/cold-snow.json' with { type: 'json' };
import sodiumNight from '../../presets/moods/sodium-night.json' with { type: 'json' };
import warmWindow from '../../presets/moods/warm-window.json' with { type: 'json' };
import { openApp } from './helpers';

const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type WeatherFixture = typeof import('./fixtures/weather');

const pick = (ids: readonly string[]): Shot[] =>
  ids.map((id) => {
    const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
    if (!found) throw new Error(`There's no built-in shot called ${id}.`);
    return found;
  });

/** PLAN step 6.1's six street shots. */
const SHOTS = pick([
  'across-the-street',
  'under-the-lamp',
  'motel-vacancy-over-lot',
  'suburbs-end-of-the-cul-de-sac',
  'apartments-playground',
  'gas-canopy-across-route-9',
]);

/** PLAN step 6.2's three rooms. */
const ROOMS = pick(['diner-booth', 'motel-from-the-bed', 'apartments-crt-desk']);

const levels = (name: string, values: Partial<Params>, clutters: readonly number[] = [0, 0.6, 1]): Record<string, Partial<Params>> => ({
  [`${name}, off`]: { ...values, holiday: 'off' },
  ...Object.fromEntries(clutters.map((clutter) => [`${name}, Christmas, clutter ${clutter}`, { ...values, holiday: 'christmas', clutter }])),
});

const save = (file: string, png: string) => writeFileSync(`tests/artifacts/${file}`, Buffer.from(png.split(',')[1] ?? '', 'base64'));

test('holiday: six street shots, off and at clutter 0, 0.6 and 1, by night and in snow', async ({ page }) => {
  test.slow();
  await openApp(page);
  const looks = {
    ...levels('Sodium night', sodiumNight.values as Partial<Params>),
    ...levels('Cold snow', coldSnow.values as Partial<Params>),
  };
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: SHOTS, looks },
  );
  save('holiday.png', png);
});

test('holiday: the three rooms, off and at clutter 0.6 and 1, by night and in the snow', async ({ page }) => {
  test.slow();
  await openApp(page);
  const looks = {
    ...levels('Sodium night', sodiumNight.values as Partial<Params>, [0.6, 1]),
    ...levels('Warm window', warmWindow.values as Partial<Params>, [0.6, 1]),
  };
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: ROOMS, looks },
  );
  save('holiday-interiors.png', png);
});
