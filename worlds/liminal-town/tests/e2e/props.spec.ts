import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import overcast from '../../presets/moods/overcast.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';

/** The props library and its gallery (step 2.4). */

const PROPS_MODULE = '/tests/e2e/fixtures/props.ts';
const WEATHER_MODULE = '/tests/e2e/fixtures/weather.ts';
type PropsFixture = typeof import('./fixtures/props');
type WeatherFixture = typeof import('./fixtures/weather');

const GALLERY = (builtinShots as Shot[]).filter((shot) => shot.area === 'prop-gallery');
/** One shot per bay, named after it (a unit test checks they match the layout). */
const BAYS = GALLERY.map((shot) => shot.id.replace('prop-gallery-', ''));

function save(path: string, dataUrl: string): void {
  writeFileSync(path, Buffer.from(dataUrl.split(',')[1] ?? '', 'base64'));
}

test('every gallery shot draws something, with no errors or warnings', async ({ page }) => {
  const problems = watchForProblems(page);
  await openApp(page);
  const drawn = await page.evaluate(
    async ({ module, shots }) => ((await import(module)) as PropsFixture).drawShots(shots),
    { module: PROPS_MODULE, shots: GALLERY },
  );
  expect(drawn).toHaveLength(13);
  for (const { id, spread, calls } of drawn) {
    console.log(`${id}: brightness spread ${spread.toFixed(1)}, ${calls} draw calls`);
    // Props under lights against fog: a flat picture would mean nothing drew.
    expect(spread, id).toBeGreaterThan(8);
  }
  expect(problems).toEqual([]);
});

test('pictures: the gallery shots at night and on an overcast day, and every prop close up', async ({ page }) => {
  test.setTimeout(300_000);
  const problems = watchForProblems(page);
  await openApp(page);
  const looks = { 'the default mood': {}, 'overcast day': overcast.values };
  save(
    'tests/artifacts/props-shots.png',
    await page.evaluate(
      async ({ module, shots, looks }) => ((await import(module)) as WeatherFixture).weatherSheet(shots, looks),
      { module: WEATHER_MODULE, shots: GALLERY, looks },
    ),
  );
  for (const bay of BAYS) {
    const sheet = await page.evaluate(
      async ({ module, bay }) => ((await import(module)) as PropsFixture).closeUps(bay),
      { module: PROPS_MODULE, bay },
    );
    save(`tests/artifacts/props-${bay}.png`, sheet);
  }
  expect(problems).toEqual([]);
});
