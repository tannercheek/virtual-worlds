import { expect, test } from '@playwright/test';
import { openApp, watchForProblems } from './helpers';
import { SKY_VIEWS } from './sky-shots';

const SKY_MODULE = '/tests/e2e/fixtures/sky.ts';
type SkyFixture = typeof import('./fixtures/sky');

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

for (const [name, view] of Object.entries(SKY_VIEWS)) {
  test(`${name}: with the glow, rain and wind at full, the frame at t01 = 0 equals t01 = 1`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, view }) => ((await import(module)) as SkyFixture).skySeam(view),
      { module: SKY_MODULE, view },
    );
    expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
    // Rain moves between the two, so the middle of the loop is never the same picture.
    expect(result.midway.pixels).toBeGreaterThan(50);
  });
}

test('the radio mast’s beacon blinks about 0.5 Hz: three blinks in a 6 s loop, on half the time', async ({
  page,
}) => {
  const frames = await page.evaluate(
    async ({ module, view }) => ((await import(module)) as SkyFixture).beaconFrames(view),
    { module: SKY_MODULE, view: SKY_VIEWS.mast },
  );
  // On for the first half of each blink and off for the rest, at 24 fps for 6 s.
  expect(frames.lit + frames.dark).toBe(144);
  expect(frames.lit).toBeGreaterThan(60);
  expect(frames.lit).toBeLessThan(84);
});

test('horizon glow 0 leaves the sky alone, and glow lights the horizon but not the sky overhead', async ({
  page,
}) => {
  const result = await page.evaluate(
    async ({ module, level, high }) => ((await import(module)) as SkyFixture).skyGlow(level, high),
    { module: SKY_MODULE, level: SKY_VIEWS.north, high: { ...SKY_VIEWS.north, pitch: 1.2 } },
  );
  expect(result.highSky).toEqual({ pixels: 0, biggest: 0 });
  expect(result.horizon.pixels).toBeGreaterThan(300);
  expect(result.horizonLight.full).toBeGreaterThan(result.horizonLight.none + 10);
});

// Thick fog hides the far land as it hides the town, so no pine the fog has taken can stand
// pale in front of it. (In clearer moods, pines nearer than about 200 m that the fog has taken
// fade to plain fog like everything else nearby, and the far land is a little darker: that's the
// price of nothing ever showing through a building. The treeline's foot fades into low haze so
// the difference stays small.)
test('White fog: far pines lost in the fog don’t stand pale against the far land, which is gone', async ({
  page,
}) => {
  const values = { fog: 0.085, fogColor: '#7c7f7a', skyColor: '#878a85' };
  for (const view of [SKY_VIEWS.south, SKY_VIEWS.tower, SKY_VIEWS.mast]) {
    const result = await page.evaluate(
      async ({ module, view, values }) => ((await import(module)) as SkyFixture).forestMelt(view, values),
      { module: SKY_MODULE, view, values },
    );
    // Hiding the forest changes nothing just above the horizon. When far pines faded to plain
    // fog in front of a darker far land, up to 3,878 of these 4,800 pixels changed.
    expect(result.band).toBe(4800);
    expect(result.changed, view.name).toBe(0);
  }
});

for (const fog of [0.06, 0.085, 0.15]) {
  test(`fog ${fog}: buildings downtown hide the far land behind them, however thick the fog`, async ({ page }) => {
    const result = await page.evaluate(
      async ({ module, view, fog }) =>
        ((await import(module)) as SkyFixture).throughTheTown(view, { fog, fogColor: '#7c7f7a', skyColor: '#878a85' }),
      { module: SKY_MODULE, view: SKY_VIEWS.town, fog },
    );
    // The glow at full and the tower and mast moved right behind the buildings change nothing
    // on them. When everything the fog took faded into the far land, up to 1,782 of these
    // pixels did.
    expect(result.band).toBe(7200);
    expect(result.changed).toBe(0);
  });
}
