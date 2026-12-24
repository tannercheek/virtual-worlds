import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { watchForProblems } from './helpers';
import { NO_MODELS_URL, isMissingPackWarning } from './no-models-server';

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const PARITY_MODULE = '/tests/e2e/fixtures/parity.ts';
type ParityFixture = typeof import('./fixtures/parity');

/** SPEC §11: the app and the prototype differ by at most this much, on average, per channel. */
const MOST_MEAN_DIFFERENCE = 3;
const ARTIFACTS = 'tests/artifacts/parity';

let problems: string[] = [];

// The prototype has no imported models, so the town is built with every model's procedural
// stand-in, as if no packs were downloaded (SPEC §13, D32). Downtown's imported car is judged
// by eye instead.
test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await page.goto(NO_MODELS_URL);
  await page.waitForFunction(() => window.__town !== undefined);
});

test.afterEach(() => {
  expect(problems.filter((problem) => !isMissingPackWarning(problem))).toEqual([]);
});

// Only the prototype's own shots have a golden picture. Later shots don't, downtown's included.
const PROTOTYPE_SHOTS = (builtinShots as Shot[]).filter((shot) => existsSync(`tests/golden/${shot.id}.png`));

for (const shot of PROTOTYPE_SHOTS) {
  test(`${shot.name} matches the prototype`, async ({ page }) => {
    const golden = `data:image/png;base64,${readFileSync(`tests/golden/${shot.id}.png`, 'base64')}`;
    const result = await page.evaluate(
      async ({ module, shot, golden }) => {
        const { compareWithGolden } = (await import(module)) as ParityFixture;
        const town = window.__town;
        const canvas = document.querySelector<HTMLCanvasElement>('#screen');
        if (!town || !canvas) throw new Error('The app has no test hooks.');
        town.fly.setView(shot);
        // Clutter 0 is the prototype exactly: none of step 2.5's detail (SPEC §13, D36).
        town.params.clutter = 0;
        // The golden images are the first frame of the loop, at the default settings.
        const draw = () => {
          town.renderer.render(0, 0);
          return canvas.toDataURL('image/png');
        };
        const ours = draw();
        const again = draw();
        return { ...(await compareWithGolden(ours, golden)), repeatable: ours === again };
      },
      { module: PARITY_MODULE, shot, golden },
    );

    mkdirSync(ARTIFACTS, { recursive: true });
    writeFileSync(`${ARTIFACTS}/${shot.id}.png`, Buffer.from(result.sheet.split(',')[1] ?? '', 'base64'));
    // Determinism: the same frame drawn twice is identical.
    expect(result.repeatable).toBe(true);
    for (const channel of result.mean) expect(channel).toBeLessThanOrEqual(MOST_MEAN_DIFFERENCE);
    test.info().annotations.push({
      type: 'mean difference',
      description: result.mean.map((value) => value.toFixed(3)).join(' / '),
    });
  });
}
