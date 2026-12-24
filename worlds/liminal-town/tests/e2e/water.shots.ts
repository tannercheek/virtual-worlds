import { readFileSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import { openApp } from './helpers';
import builtinShots from '../../presets/shots.json' with { type: 'json' };

const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type WeatherFixture = typeof import('./fixtures/weather');

const mood = (id: string) => (JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood).values;

/** A night, a wet night and a fog (step 3.3), plus a dusk with the glow, as the lake is for. */
const LOOKS = {
  'Sodium night': mood('sodium-night'),
  'Rain, late': mood('rain-late'),
  'White fog': mood('white-fog'),
  'Dusk, glow 0.6': {
    ...mood('overcast'),
    fog: 0.035,
    fogColor: '#59605a',
    skyColor: '#6e6a5c',
    ambientColor: '#6a716a',
    horizonColor: '#d9a35a',
    horizonGlow: 0.6,
    lamp: 0.2,
    rain: 0.6,
    wet: 0.9,
    wind: 0.4,
    mist: 0.5,
  },
};

const SHOTS = (builtinShots as Shot[]).filter((shot) => shot.area === 'water-check');

test('water: every Water check shot in four looks', async ({ page }) => {
  await openApp(page);
  const sheet = await page.evaluate(
    async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    { module: WEATHER_MODULE, shots: SHOTS, looks: LOOKS },
  );
  writeFileSync('tests/artifacts/water.png', Buffer.from(sheet.split(',')[1] ?? '', 'base64'));
});
