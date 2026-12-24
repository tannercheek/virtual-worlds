import { expect, test } from '@playwright/test';
import { PROTOTYPE_MATERIAL, PROTOTYPE_TEXTURES, SIGN_NAMES } from '../prototype';
import { openApp, watchForProblems } from './helpers';

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const TEXTURES_MODULE = '/tests/e2e/fixtures/textures.ts';
type Textures = typeof import('./fixtures/textures');

test('signs are identical after a reload, and match the prototype', async ({ page }) => {
  const problems = watchForProblems(page);
  const drawSigns = () =>
    page.evaluate(
      async (module) => ((await import(module)) as Textures).signPixels(),
      TEXTURES_MODULE,
    );

  await openApp(page);
  const first = await drawSigns();
  await page.reload();
  const second = await drawSigns();
  const prototype = await page.evaluate(
    async ({ module, code, names }) =>
      ((await import(module)) as Textures).prototypeSignPixels(code, names),
    { module: TEXTURES_MODULE, code: PROTOTYPE_TEXTURES + PROTOTYPE_MATERIAL, names: SIGN_NAMES },
  );

  expect(Object.keys(first).sort()).toEqual(Object.values(SIGN_NAMES).sort());
  for (const [name, pixels] of Object.entries(first)) {
    // Blank signs would match too, so check that each has lettering or a drawing.
    expect(new Set(pixels).size, name).toBeGreaterThan(5);
    expect(second[name], `${name} after a reload`).toEqual(pixels);
    expect(prototype[name], `${name} in the prototype`).toEqual(pixels);
  }
  expect(problems).toEqual([]);
});

test('a PNG replaces the texture with its name, and bad files only give a warning', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  await openApp(page);
  const result = await page.evaluate(
    async (module) => ((await import(module)) as Textures).tryOverrides(),
    TEXTURES_MODULE,
  );

  expect(result).toEqual({
    // The prototype's 35, the forest's pine and the water's ripples.
    count: 37,
    replaced: ['redBrick'],
    allPixelated: true,
    hasUnknown: false,
    // Exact colours, the right way up.
    bottom: [10, 30, 200],
    top: [200, 30, 10],
  });
  expect(problems.sort()).toEqual([
    'Couldn\'t open /assets/textures/concrete.png, so the built-in "concrete" texture is used instead.',
    'Ignored /assets/textures/bricks.png, because no texture is called "bricks".',
  ]);
});
