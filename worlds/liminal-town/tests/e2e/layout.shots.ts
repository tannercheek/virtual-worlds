import { writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Params } from '../../src/state/params';
import overcast from '../../presets/moods/overcast.json' with { type: 'json' };
import sodiumNight from '../../presets/moods/sodium-night.json' with { type: 'json' };
import { openApp } from './helpers';
import { ROAD_VIEWS } from './road-views';

const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type WeatherFixture = typeof import('./fixtures/weather');

test('roads: from downtown out along each road, at night and by day', async ({ page }) => {
  test.setTimeout(180_000);
  await openApp(page);
  const looks = {
    'Sodium night': sodiumNight.values as Partial<Params>,
    'Overcast day': overcast.values as Partial<Params>,
  };
  const sheet = await page.evaluate(
    async ({ module, shots, looks }) =>
      ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
    // The view from high up is all fog by design: it's only there to count draw calls.
    { module: WEATHER_MODULE, shots: ROAD_VIEWS.filter((view) => view.id !== 'high-forest'), looks },
  );
  writeFileSync('tests/artifacts/roads.png', Buffer.from(sheet.split(',')[1] ?? '', 'base64'));
});
