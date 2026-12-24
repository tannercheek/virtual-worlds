import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import { sortMoods } from '../../src/state/moods';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp } from './helpers';

const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type WeatherFixture = typeof import('./fixtures/weather');

const MOODS = sortMoods(
  readdirSync('presets/moods')
    .filter((name) => name.endsWith('.json'))
    .map((name) => JSON.parse(readFileSync(`presets/moods/${name}`, 'utf8')) as Mood),
);
const SHOTS = ['diner-from-outside', 'under-the-lamp'].map((id) =>
  (builtinShots as Shot[]).find((shot) => shot.id === id),
);

test('moods: each built-in mood in two shots', async ({ page }) => {
  await openApp(page);
  const looks = Object.fromEntries(MOODS.map((mood) => [mood.name, { ...mood.values, mood: mood.id }]));
  const sheet = await page.evaluate(
    async ({ module, shots, looks }) =>
      ((await import(module)) as WeatherFixture).weatherSheet(shots, looks, true),
    { module: WEATHER_MODULE, shots: SHOTS as Shot[], looks },
  );
  writeFileSync('tests/artifacts/moods.png', Buffer.from(sheet.split(',')[1] ?? '', 'base64'));
});
