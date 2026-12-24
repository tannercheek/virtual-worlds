import { readFileSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Mood } from '../../src/engine/io';
import { openApp } from './helpers';
import { SKY_VIEWS } from './sky-shots';

const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type WeatherFixture = typeof import('./fixtures/weather');

const mood = (id: string) => (JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood).values;

/** Each view in a night, a dusk with the glow up, and a fog: the sky is judged by eye. */
const LOOKS = {
  'Sodium night': mood('sodium-night'),
  'Blue hour, glow 0.5': { ...mood('blue-hour'), horizonColor: '#d9a35a', horizonGlow: 0.5 },
  'Dusk, glow 0.8': {
    ...mood('overcast'),
    fog: 0.035,
    fogColor: '#59605a',
    skyColor: '#6e6a5c',
    horizonColor: '#d9a35a',
    horizonGlow: 0.8,
    mist: 0.5,
  },
  'White fog': mood('white-fog'),
};

for (const [name, view] of Object.entries(SKY_VIEWS)) {
  test(`sky: ${name}`, async ({ page }) => {
    await openApp(page);
    const sheet = await page.evaluate(
      async ({ module, shots, looks }) =>
        ((await import(module)) as WeatherFixture).weatherSheet(shots, looks, true),
      { module: WEATHER_MODULE, shots: [view], looks: LOOKS },
    );
    writeFileSync(`tests/artifacts/sky-${name}.png`, Buffer.from(sheet.split(',')[1] ?? '', 'base64'));
  });
}
