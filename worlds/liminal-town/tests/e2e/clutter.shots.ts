import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import type { Params } from '../../src/state/params';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import rainLate from '../../presets/moods/rain-late.json' with { type: 'json' };
import snowNight from '../../presets/moods/snow-night.json' with { type: 'json' };
import { openApp } from './helpers';

const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type WeatherFixture = typeof import('./fixtures/weather');

const shot = (id: string): Shot => {
  const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no built-in shot called ${id}.`);
  return found;
};

/** PLAN step 2.5: three downtown shots at clutter 0 (the prototype), 0.6 and 1. */
const CLUTTER_SHOTS = ['across-the-street', 'under-the-lamp', 'down-the-road'].map(shot);
const LEVELS: Record<string, Partial<Params>> = {
  'clutter 0': { clutter: 0 },
  'clutter 0.6': { clutter: 0.6 },
  'clutter 1': { clutter: 1 },
};

async function sheet(page: import('@playwright/test').Page, file: string, shots: Shot[], looks: Record<string, Partial<Params>>) {
  const png = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots, looks },
  );
  writeFileSync(`tests/artifacts/${file}`, Buffer.from(png.split(',')[1] ?? '', 'base64'));
}

test('clutter: three downtown shots at clutter 0, 0.6 and 1', async ({ page }) => {
  await openApp(page);
  await sheet(page, 'clutter.png', CLUTTER_SHOTS, LEVELS);
});

test('clutter in rain and snow, and the other downtown shots, at the default 0.6', async ({ page }) => {
  await openApp(page);
  const shots = ['intersection', 'parking-lot', 'diner-from-outside', ...CLUTTER_SHOTS.map((s) => s.id)].map(shot);
  await sheet(page, 'clutter-weather.png', shots, {
    'clutter 0, rain': { ...(rainLate.values as Partial<Params>), clutter: 0 },
    'clutter 0.6, rain': rainLate.values as Partial<Params>,
    'clutter 0.6, snow': snowNight.values as Partial<Params>,
  });
});
