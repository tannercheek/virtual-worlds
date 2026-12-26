import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';

/* Lightning (PLAN 7.3, SPEC §6.5). */

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const LIGHTNING_MODULE = '/tests/e2e/fixtures/lightning.ts';
type LightningFixture = typeof import('./fixtures/lightning');

const NOTHING = { pixels: 0, biggest: 0 };
/** No frame's average brightness may pass this, out of 255 (DESIGN §17: no blown-out frames). */
const BRIGHTEST_MEAN = 165;

const mood = (id: string) => (JSON.parse(readFileSync(`presets/moods/${id}.json`, 'utf8')) as Mood).values;
const shot = (id: string): Shot => {
  const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no built-in shot called ${id}.`);
  return found;
};

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

// A street, open sky over water, a room behind wet glass, and the far mountains over a canopy.
const SHOTS = ['down-the-road', 'lakeside-lake-and-mountains', 'diner-booth', 'gas-canopy-across-route-9'].map(shot);
// Dark rain, then the brightest moods: grey day, white fog, snow on the ground.
const MOODS = ['rain-late', 'overcast', 'white-fog', 'cold-snow'];

for (const view of SHOTS) {
  test(`${view.name}: the loop joins, nothing changes between flashes, and no flash is blown out`, async ({ page }) => {
    for (const id of MOODS) {
      const check = await page.evaluate(
        async ({ module, view, look }) => ((await import(module)) as LightningFixture).loopCheck(view, look),
        { module: LIGHTNING_MODULE, view, look: { ...mood(id), wind: 1 } },
      );
      expect(check.seam, id).toEqual(NOTHING);
      expect(check.between, id).toEqual(NOTHING);
      expect(check.lit.mean, id).toBeGreaterThan(check.dark.mean);
      expect(check.lit.mean, id).toBeLessThan(BRIGHTEST_MEAN);
      expect(check.lit.white - check.dark.white, id).toBeLessThan(0.01);
      // In dark rain, a flash has to be plain to see.
      if (id === 'rain-late') expect(check.lit.mean, id).toBeGreaterThan(check.dark.mean + 5);
    }
  });
}

test('a whole 6 s loop in dark rain: two flashes, each two flickers, and dark in between', async ({ page }) => {
  const means = await page.evaluate(
    async ({ module, view, look }) => ((await import(module)) as LightningFixture).meanOfEachFrame(view, look),
    {
      module: LIGHTNING_MODULE,
      view: shot('gas-canopy-across-route-9'),
      look: { ...mood('rain-late'), lightning: 1, lampFlicker: 0, signs: 0, interiorFlicker: 0 },
    },
  );
  expect(means).toHaveLength(144);
  const quiet = means[0]?.mean ?? 0;
  const jumps = means.filter(({ mean }, i) => i > 0 && mean - (means[i - 1]?.mean ?? 0) > 10);
  expect(jumps).toHaveLength(4);
  for (const { mean } of means) expect(mean).toBeLessThan(BRIGHTEST_MEAN);
  // Lit for about a second in each flash, and otherwise as dark as with no lightning.
  expect(means.filter(({ mean }) => mean < quiet + 4).length).toBeGreaterThan(90);
});

test('the slider is under Weather, and a built-in mood turns it off', async ({ page }) => {
  const slider = page.locator('#p-lightning');
  await page.locator('#p-mood').selectOption('rain-late');
  await expect(slider).toHaveValue('0');
  await slider.fill('0.8');
  expect(await page.evaluate(() => window.__town?.params.lightning)).toBe(0.8);
  await page.locator('#p-mood').selectOption('snow-night');
  await expect(slider).toHaveValue('0');
  expect(await page.evaluate(() => window.__town?.params.lightning)).toBe(0);
});
