import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import { openApp } from './helpers';
import { WEATHER_SHOTS } from './weather-shots';

const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type WeatherFixture = typeof import('./fixtures/weather');

test('weather: three shots, clear, in rain and in snow', async ({ page }) => {
  await openApp(page);
  const sheet = await page.evaluate(
    async ({ module, shots }) => ((await import(module)) as WeatherFixture).weatherSheet(shots),
    { module: WEATHER_MODULE, shots: WEATHER_SHOTS },
  );
  writeFileSync('tests/artifacts/weather.png', Buffer.from(sheet.split(',')[1] ?? '', 'base64'));
});
