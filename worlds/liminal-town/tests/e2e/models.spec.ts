import { expect, test } from '@playwright/test';
import { MODELS, PACKS } from '../../src/world/assets/manifest';
import { findUsedModels } from '../../tools/model-files';
import { openApp, watchForProblems } from './helpers';
import { NO_MODELS_URL } from './no-models-server';

/** Model import (step 2.3, SPEC §6.14). */

const MODELS_MODULE = '/tests/e2e/fixtures/models.ts';
type ModelsFixture = typeof import('./fixtures/models');

const PLACED = new Set<string>(MODELS.map(({ id }) => id));
/** The person's files aren't placed as props (see person.spec.ts). */
const ON_DISK = findUsedModels('assets/models')
  .filter(({ entry, file }) => file !== null && PLACED.has(entry.id))
  .map(({ entry }) => entry.id);

test('every model whose pack is downloaded is imported, with no errors or warnings', async ({ page }) => {
  test.skip(ON_DISK.length === 0, 'No model packs are downloaded on this computer.');
  const problems = watchForProblems(page);
  await openApp(page);
  const imported = await page.evaluate(
    (ids) => ids.filter((id) => window.__town?.models.has(id)),
    MODELS.map((entry) => entry.id),
  );
  expect(imported).toEqual(ON_DISK);
  expect(problems).toEqual([]);
});

test('every model and every stand-in draws, filling a fair part of its own frame', async ({ page }) => {
  const problems = watchForProblems(page);
  await openApp(page);
  for (const entry of MODELS) {
    const [imported, standIn] = await page.evaluate(
      async ({ module, id }) => {
        const fixture = (await import(module)) as ModelsFixture;
        return [await fixture.coverage(id, true), await fixture.coverage(id, false)];
      },
      { module: MODELS_MODULE, id: entry.id },
    );
    // Framed to fit, a model covers a good part of the picture. Nothing drawn covers none.
    // A string of lights is mostly the gaps between its bulbs.
    const least = entry.id === 'holiday-lights' ? 0.025 : 0.05;
    if (ON_DISK.includes(entry.id)) expect(imported, `${entry.id}, imported`).toBeGreaterThan(least);
    expect(standIn, `${entry.id}, stand-in`).toBeGreaterThan(least);
  }
  expect(problems).toEqual([]);
});

test('without any packs the app still opens, uses stand-ins, and warns once per pack', async ({ page }) => {
  const problems = watchForProblems(page);
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(NO_MODELS_URL);
  await page.waitForFunction(() => window.__town !== undefined);

  const imported = await page.evaluate(
    (ids) => ids.filter((id) => window.__town?.models.has(id)),
    MODELS.map((entry) => entry.id),
  );
  expect(imported).toEqual([]);
  expect(errors).toEqual([]);
  // Only the missing-pack warnings, one for each pack, each naming its folder.
  const packs = Object.values(PACKS);
  expect(problems).toHaveLength(packs.length);
  for (const pack of packs) {
    expect(problems.filter((warning) => warning.includes(`assets/models/${pack.folder}/`))).toHaveLength(1);
  }

  // Asking for a model gives its stand-in.
  const names = await page.evaluate(
    (ids) => ids.map((id) => window.__town?.models.place(id).name),
    MODELS.map((entry) => entry.id),
  );
  expect(names).toEqual(MODELS.map((entry) => `${entry.id} (procedural)`));
});

test('the PSX material can take colours from the corners of a model', async ({ page }) => {
  const problems = watchForProblems(page);
  await openApp(page);
  const [plain, coloured] = await page.evaluate(async (module) => {
    const fixture = (await import(module)) as ModelsFixture;
    return [await fixture.vertexColourPixel(false), await fixture.vertexColourPixel(true)];
  }, MODELS_MODULE);
  expect(plain[0]).toBeGreaterThan(240);
  expect(plain[1]).toBeGreaterThan(240);
  expect(coloured[1]).toBeGreaterThan(coloured[0] * 3);
  expect(coloured[1]).toBeGreaterThan(coloured[2] * 3);
  expect(problems).toEqual([]);
});
