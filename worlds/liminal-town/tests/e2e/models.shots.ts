import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp } from './helpers';

const MODELS_MODULE = '/tests/e2e/fixtures/models.ts';
const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type ModelsFixture = typeof import('./fixtures/models');
type WeatherFixture = typeof import('./fixtures/weather');

function save(path: string, dataUrl: string): void {
  writeFileSync(path, Buffer.from(dataUrl.split(',')[1] ?? '', 'base64'));
}

test('models: each imported model next to its procedural stand-in, in the default mood', async ({ page }) => {
  test.setTimeout(180_000);
  await openApp(page);
  const sheet = await page.evaluate(
    async (module) => ((await import(module)) as ModelsFixture).modelSheet(),
    MODELS_MODULE,
  );
  save('tests/artifacts/models.png', sheet);
});

test('models: a car, a bed, a rock and the mixed grove, clear, in rain and in snow', async ({ page }) => {
  test.setTimeout(180_000);
  await openApp(page);
  const grove = (builtinShots as Shot[]).filter((shot) => shot.id === 'model-check-grove');
  const sheet = await page.evaluate(
    async ({ models, weather, grove }) => {
      const shots = ((await import(models)) as ModelsFixture).sampleShots();
      return ((await import(weather)) as WeatherFixture).weatherSheet([...shots, ...grove]);
    },
    { models: MODELS_MODULE, weather: WEATHER_MODULE, grove },
  );
  save('tests/artifacts/models-weather.png', sheet);
});

test('models: the three Model check shots, as the owner sees them', async ({ page }) => {
  test.setTimeout(180_000);
  await openApp(page);
  const shots = (builtinShots as Shot[]).filter((shot) => shot.area === 'model-check');
  const sheet = await page.evaluate(
    async ({ weather, shots }) =>
      ((await import(weather)) as WeatherFixture).weatherSheet(shots, { 'the default mood': {} }, true),
    { weather: WEATHER_MODULE, shots },
  );
  save('tests/artifacts/models-shots.png', sheet);
});

test('models: the downtown car in the shots that show it, clear, in rain and in snow', async ({ page }) => {
  test.setTimeout(180_000);
  await openApp(page);
  const shots = (builtinShots as Shot[]).filter((shot) => ['parking-lot', 'diner-from-outside'].includes(shot.id));
  const sheet = await page.evaluate(
    async ({ weather, shots }) => ((await import(weather)) as WeatherFixture).weatherSheet(shots),
    { weather: WEATHER_MODULE, shots },
  );
  save('tests/artifacts/downtown-car.png', sheet);
});
