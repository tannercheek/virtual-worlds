import { readFileSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp } from './helpers';

const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type WeatherFixture = typeof import('./fixtures/weather');

const mood = (id: string) => (JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood).values;
const SHOTS = ['down-the-road', 'intersection'].map((id) => {
  const shot = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!shot) throw new Error(`There's no built-in shot called ${id}.`);
  return shot;
});

test('mist: Ground mist 0, 0.5 and 1, and Black lift 0 and 0.06', async ({ page }) => {
  await openApp(page);
  const night = mood('sodium-night');
  const fog = mood('white-fog');
  const looks = {
    'Sodium night, mist 0': { ...night, mist: 0 },
    'Sodium night, mist 0.5': { ...night, mist: 0.5 },
    'Sodium night, mist 1': { ...night, mist: 1 },
    'White fog, mist 0': { ...fog, mist: 0 },
    'White fog, mist 0.4': fog,
    'White fog, mist 1, height 6': { ...fog, mist: 1, mistHeight: 6 },
    'Sodium night, lift 0': { ...night, lift: 0 },
    'Sodium night, lift 0.06': { ...night, lift: 0.06 },
  };
  const sheet = await page.evaluate(
    async ({ module, shots, looks }) =>
      ((await import(module)) as WeatherFixture).weatherSheet(shots, looks, true),
    { module: WEATHER_MODULE, shots: SHOTS, looks },
  );
  writeFileSync('tests/artifacts/mist.png', Buffer.from(sheet.split(',')[1] ?? '', 'base64'));
});
