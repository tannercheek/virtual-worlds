import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { readZip } from '../files';
import { openApp, watchForProblems } from './helpers';

/* The animation step (PLAN 7.1, SPEC §6.2): motion held for 2, 3 or 4 frames. */

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const ANIM_STEP_MODULE = '/tests/e2e/fixtures/anim-step.ts';
type AnimStepFixture = typeof import('./fixtures/anim-step');

const NOTHING = { pixels: 0, biggest: 0 };

// Falling weather and a flickering lamp, a flickering room behind wet glass, trees, and water.
const SHOTS = ['under-the-lamp', 'diner-booth', 'park-bench-by-the-pond', 'lakeside-lake-and-mountains'].map(
  (id) => {
    const shot = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
    if (!shot) throw new Error(`There's no built-in shot called ${id}.`);
    return shot;
  },
);

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

for (const shot of SHOTS) {
  test(`${shot.name}: Off changes nothing, and each step holds its frames and the seam`, async ({
    page,
  }) => {
    const off = await page.evaluate(
      async ({ module, shot }) => ((await import(module)) as AnimStepFixture).offAgainstBefore(shot),
      { module: ANIM_STEP_MODULE, shot },
    );
    expect(off).toEqual(off.map(() => NOTHING));

    for (const step of [2, 3, 4]) {
      const result = await page.evaluate(
        async ({ module, shot, step }) => ((await import(module)) as AnimStepFixture).held(shot, step),
        { module: ANIM_STEP_MODULE, shot, step },
      );
      expect(result.within, `step ${step}`).toEqual(result.within.map(() => NOTHING));
      expect(result.lastGroup, `step ${step}`).toEqual(NOTHING);
      expect(result.seam, `step ${step}`).toEqual(NOTHING);
      // Holding proves nothing if nothing moves.
      expect(result.next.pixels, `step ${step}`).toBeGreaterThan(200);
    }
  });
}

test('an exported loop at step 2 has its frames in identical pairs', async ({ page }) => {
  test.setTimeout(180_000);
  await page.getByRole('button', { name: 'Under the lamp', exact: true }).click();
  await page.locator('#p-mood').selectOption('rain-late');
  await page.locator('#p-loop').fill('2');
  await page.locator('#p-out').selectOption('1080');
  await page.locator('#p-animStep').selectOption('2');
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 180_000 }),
    page.getByRole('button', { name: 'Export loop' }).click(),
  ]);
  const entries = readZip(new Uint8Array(await readFile(await download.path())));
  const frames = entries.filter((entry) => entry.name.endsWith('.png')).map((entry) => Buffer.from(entry.data));
  expect(frames).toHaveLength(48);
  for (let i = 0; i < 48; i += 2) {
    expect(frames[i]?.equals(frames[i + 1] ?? Buffer.alloc(0)), `frames ${i} and ${i + 1}`).toBe(true);
    // The pair after the last is the first, so this covers the join as well.
    expect(frames[i]?.equals(frames[(i + 2) % 48] ?? Buffer.alloc(0)), `frames ${i} and ${i + 2}`).toBe(false);
  }
  const render = entries.find((entry) => entry.name.endsWith('render.json'));
  expect(JSON.parse(new TextDecoder().decode(render?.data))).toMatchObject({
    snapshot: { settings: { animStep: 2 } },
  });
});

test("a loop the step doesn't fit is refused with what to do about it", async ({ page }) => {
  let downloads = 0;
  page.on('download', () => downloads++);
  await page.locator('#p-loop').fill('2.5');
  await page.locator('#p-fps').selectOption('30');
  await page.locator('#p-animStep').selectOption('4');
  await page.getByRole('button', { name: 'Export loop' }).click();
  await expect(page.locator('.toast')).toHaveText(
    "Animation step 4 doesn't fit a 2.5 s loop at 30 fps. Set Loop length to 4 s, or Animation step to Off.",
  );
  await page.screenshot({ path: 'tests/artifacts/anim-step-refused.png' });
  // The app is ready to try again.
  await expect(page.getByRole('button', { name: 'Export loop' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeHidden();
  await expect(page.locator('#rail')).toHaveJSProperty('inert', false);
  await page.waitForTimeout(500);
  expect(downloads).toBe(0);
});
