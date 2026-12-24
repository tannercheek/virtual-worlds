import { readFileSync, writeFileSync } from 'node:fs';
import { test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp } from './helpers';

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const REACH_MODULE = '/tests/e2e/fixtures/reach.ts';
type ReachFixture = typeof import('./fixtures/reach');

const mood = (id: string) => (JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood).values;
const shot = (id: string): Shot => {
  const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no built-in shot called ${id}.`);
  return found;
};

/**
 * Step 5.2 (D56): the views where leaving out what's beyond the fog's reach changes the most,
 * each drawn with everything, with the far things left out, and where the two differ.
 */
test('reach: the views that change most when far things are left out', async ({ page }) => {
  await openApp(page);
  const cases = [
    { name: 'Down the road, Overcast', view: shot('down-the-road'), look: mood('overcast') },
    { name: 'Payphone close-up, Overcast', view: shot('gas-payphone'), look: mood('overcast') },
    { name: 'Model check: nature, Overcast', view: shot('model-check-nature'), look: mood('overcast') },
    { name: 'Down the road, Sodium night', view: shot('down-the-road'), look: mood('sodium-night') },
    { name: 'Model check: cars, Overcast, wobble off', view: shot('model-check-cars'), look: { ...mood('overcast'), snap: 0 } },
  ];
  const sheet = await page.evaluate(
    async ({ module, cases }) => ((await import(module)) as ReachFixture).reachSheet(cases),
    { module: REACH_MODULE, cases },
  );
  writeFileSync('tests/artifacts/reach-check.png', Buffer.from(sheet.split(',')[1] ?? '', 'base64'));
});
