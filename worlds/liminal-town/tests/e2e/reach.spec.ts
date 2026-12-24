import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';

/*
 * Step 5.2 (D56): everything outdoors wholly beyond 260 m is left out, since the fog has taken
 * it and the sky paints the same far land behind it. These check the picture doesn't change.
 */

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const REACH_MODULE = '/tests/e2e/fixtures/reach.ts';
type ReachFixture = typeof import('./fixtures/reach');

const mood = (id: string) => (JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood).values;
/** The default mood, and Overcast, the clearest, where the far land is darkest against the fog. */
const MOODS = { 'Sodium night': mood('sodium-night'), Overcast: mood('overcast') };

/**
 * With the wobble off, a far thing fades into exactly the far land the sky paints behind it,
 * so leaving it out changes only rounding on the far land's edges: 6 pixels at most on a real
 * graphics card. Software WebGL works out far positions less precisely, so from the check areas
 * far south (700 m from the town) a few dozen of those edge pixels round the other way: 50 at
 * most where it was measured. A twentieth of a percent of the picture allows for that.
 */
const MOST_SHARE_WOBBLE_OFF = 0.0005;

/**
 * With the wobble on, a far thing's corners snap to the screen grid, so the far land it paints
 * over itself sits up to a pixel off the sky's own. Leaving it out moves those edges back, on
 * the far treeline only: a quarter of a percent of the picture at most where it was measured.
 */
const MOST_SHARE_WOBBLE_ON = 0.005;

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

const compareAll = (page: import('@playwright/test').Page, look: Record<string, unknown>) =>
  page.evaluate(
    async ({ module, shots, look }) => {
      const { compareReach } = (await import(module)) as ReachFixture;
      return shots.map((shot) => ({ id: shot.id, ...compareReach(shot, look) }));
    },
    { module: REACH_MODULE, shots: builtinShots as Shot[], look },
  );

for (const [name, values] of Object.entries(MOODS)) {
  test(`${name}, wobble off: every built-in shot looks the same with what's beyond reach left out`, async ({
    page,
  }) => {
    test.setTimeout(300_000);
    const results = await compareAll(page, { ...values, snap: 0 });
    for (const result of results) {
      console.log(`${result.id}: ${result.pixels} pixels differ, biggest ${result.biggest}/255; ` +
        `${result.calls.all} -> ${result.calls.leftOut} calls, ${result.triangles.all} -> ${result.triangles.leftOut} triangles`);
    }
    const picture = await page.evaluate(() => {
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      return (canvas?.width ?? 0) * (canvas?.height ?? 0);
    });
    const over = results.filter((result) => result.pixels > picture * MOST_SHARE_WOBBLE_OFF);
    expect(over.map((result) => `${result.id}: ${result.pixels} pixels`)).toEqual([]);
    // It's only worth it if it saves something: from at least some shots, a lot.
    const saved = results.filter((result) => result.triangles.leftOut < result.triangles.all * 0.7);
    expect(saved.length).toBeGreaterThan(10);
  });
}

test("Overcast, wobble on: only the far treeline's edges move, by a pixel", async ({ page }) => {
  test.setTimeout(300_000);
  const results = await compareAll(page, MOODS.Overcast);
  const picture = await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#screen');
    return (canvas?.width ?? 0) * (canvas?.height ?? 0);
  });
  for (const result of results) {
    console.log(`${result.id}: ${result.pixels} pixels differ (${((100 * result.pixels) / picture).toFixed(2)} %)`);
  }
  const over = results.filter((result) => result.pixels > picture * MOST_SHARE_WOBBLE_ON);
  expect(over.map((result) => `${result.id}: ${result.pixels} pixels`)).toEqual([]);
});
