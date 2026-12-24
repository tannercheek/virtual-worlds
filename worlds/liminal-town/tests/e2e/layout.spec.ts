import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openApp, watchForProblems } from './helpers';
import { ROAD_VIEWS } from './road-views';

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const MAP_MODULE = '/tests/e2e/fixtures/map.ts';
type MapFixture = typeof import('./fixtures/map');

/** SPEC §8: draw calls and triangles from any view. */
const MOST_DRAW_CALLS = 400;
const MOST_TRIANGLES = 400_000;

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test('the whole map, from straight above, is saved to tests/artifacts/map.png', async ({ page }) => {
  const map = await page.evaluate(
    async (module) => ((await import(module)) as MapFixture).drawMap(),
    MAP_MODULE,
  );
  mkdirSync('tests/artifacts', { recursive: true });
  writeFileSync('tests/artifacts/map.png', Buffer.from(map.png.split(',')[1] ?? '', 'base64'));
  // Land, forest, roads and areas: far more than a blank or black picture would have.
  expect(map.colours).toBeGreaterThan(50);
});

// Along every road out of town and high over the forest, the town stays cheap to draw.
for (const view of ROAD_VIEWS) {
  test(`${view.name}: under ${MOST_DRAW_CALLS} draw calls`, async ({ page }) => {
    const stats = await page.evaluate((view) => {
      const town = window.__town;
      if (!town) throw new Error('The app has no test hooks.');
      town.fly.setView(view);
      town.renderer.render(0, 0);
      return { ...town.renderer.stats };
    }, view);
    console.log(`${view.id}: ${stats.calls} draw calls, ${stats.triangles} triangles`);
    test.info().annotations.push({
      type: 'draw calls / triangles',
      description: `${stats.calls} / ${stats.triangles}`,
    });
    expect(stats.calls).toBeGreaterThan(0);
    expect(stats.calls).toBeLessThan(MOST_DRAW_CALLS);
    expect(stats.triangles).toBeLessThan(MOST_TRIANGLES);
  });
}
