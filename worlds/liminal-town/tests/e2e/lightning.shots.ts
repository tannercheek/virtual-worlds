import { readFileSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp } from './helpers';

const LIGHTNING_MODULE = '/tests/e2e/fixtures/lightning.ts';
type LightningFixture = typeof import('./fixtures/lightning');

const mood = (id: string) => (JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood).values;
const shot = (id: string): Shot => {
  const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no built-in shot called ${id}.`);
  return found;
};
const save = (name: string, url: string) =>
  writeFileSync(`tests/artifacts/${name}.png`, Buffer.from(url.split(',')[1] ?? '', 'base64'));

test('lightning: shots without and with a flash', async ({ page }) => {
  await openApp(page);
  const pairs = [
    ['down-the-road', 'rain-late'],
    ['intersection', 'rain-late'],
    ['diner-booth', 'rain-late'],
    ['lakeside-lake-and-mountains', 'rain-late'],
    ['gas-canopy-across-route-9', 'rain-late'],
    ['park-gazebo-in-fog', 'rain-late'],
    ['suburbs-end-of-the-cul-de-sac', 'amber-dusk-rain'],
    ['forest-power-line-cut', 'amber-dusk-rain'],
    ['down-the-road', 'snow-night'],
    ['school-empty-lot-and-flagpole', 'white-fog'],
    ['apartments-high-window', 'rain-late'],
    ['under-the-lamp', 'sodium-night'],
  ] as const;
  const views = pairs.map(([id, look]) => ({ name: `${shot(id).name} (${look})`, view: shot(id), look: mood(look) }));
  save(
    'lightning',
    await page.evaluate(
      async ({ module, views }) => ((await import(module)) as LightningFixture).peakSheet(views),
      { module: LIGHTNING_MODULE, views },
    ),
  );
});

test('lightning: one flash, frame by frame', async ({ page }) => {
  await openApp(page);
  save(
    'lightning-strip',
    await page.evaluate(
      async ({ module, view, look }) => ((await import(module)) as LightningFixture).flashStrip(view, look, 24),
      { module: LIGHTNING_MODULE, view: shot('lakeside-lake-and-mountains'), look: mood('rain-late') },
    ),
  );
});
