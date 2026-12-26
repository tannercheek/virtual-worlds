import { readFileSync, readdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Mood, Shot } from '../../src/engine/io';
import { NOT_IN_MOODS } from '../../src/state/moods';
import { DEFAULT_PARAMS, SCHEMA, isShown, type Entry } from '../../src/state/params';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';

// Held in variables so TypeScript doesn't look for these dev-server addresses on disk.
const PANEL_MODULE = '/tests/e2e/fixtures/panel.ts';
const PARITY_MODULE = '/tests/e2e/fixtures/parity.ts';
type PanelFixture = typeof import('./fixtures/panel');
type ParityFixture = typeof import('./fixtures/parity');

const MOODS = readdirSync('presets/moods')
  .filter((name) => name.endsWith('.json'))
  .map(
  (name) => JSON.parse(readFileSync(`presets/moods/${name}`, 'utf8')) as Mood,
);
const DINER_BOOTH = (builtinShots as Shot[])[0];
const SHOWN = SCHEMA.filter(isShown);

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
  // A still frame, so only the settings change the picture.
  await page.getByRole('button', { name: 'Play or pause' }).click();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

/** Sets the app's settings straight, then has the panel show them. */
async function setParams(page: Page, values: Record<string, number | string>): Promise<void> {
  await page.evaluate((values) => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    Object.assign(town.params, values);
    town.sync();
  }, values);
}

const params = (page: Page) =>
  page.evaluate(() => ({ ...(window.__town?.params ?? {}) }) as Record<string, number | string>);

const probe = (page: Page) =>
  page.evaluate(async (module) => ((await import(module)) as PanelFixture).probe(), PANEL_MODULE);

/** A different allowed value, far enough from the old one to show. */
function otherValue(entry: Entry, current: number | string): number | string {
  if (entry.type === 'color') return current === '#3366cc' ? '#cc6633' : '#3366cc';
  if (entry.type === 'select') {
    const option = entry.options.find((candidate) => candidate.value !== current);
    if (!option) throw new Error(`${entry.key} has only one option.`);
    return option.value;
  }
  const { min, max, step } = entry;
  const at = (share: number) => min + Math.round(((max - min) * share) / step) * step;
  const value = Number((current === at(0.8) ? at(0.2) : at(0.8)).toFixed(4));
  return value;
}

async function setControl(page: Page, entry: Entry, value: number | string): Promise<void> {
  const control = page.locator(`#p-${entry.key}`);
  if (entry.type === 'select') await control.selectOption(String(value));
  else await control.fill(String(value));
}

test('moving each control changes what the shaders get, and moving it back undoes it', async ({
  page,
}) => {
  test.setTimeout(120_000);
  if (!DINER_BOOTH) throw new Error('Missing shot.');
  // The diner booth sees the room, the window and the street. A little weather lets the
  // drops and wind show.
  await page.getByRole('button', { name: 'Diner booth', exact: true }).click();
  // The smallest picture, since every control is drawn twice.
  // Holiday lights only does something at Christmas: the diner's window has a string.
  // Move amount and Moves per loop only do something while the camera moves.
  // Pose and Facing only do something to someone in view: he's in the aisle.
  const person = { person: 'suit', personX: -1.6, personY: 0, personZ: 8.9 };
  await setParams(page, { rain: 0.5, snow: 0.3, res: 216, holiday: 'christmas', camMove: 'dolly', ...person });
  // Some sections start folded, and a hidden control can't be moved.
  await page.evaluate(() => {
    for (const section of document.querySelectorAll('details')) section.open = true;
  });
  const start = await params(page);
  const baseline = await probe(page);

  for (const entry of SHOWN) {
    // The mood has its own test below. The output size is only used by exports (step 1.10).
    if (entry.key === 'mood') continue;
    const before = start[entry.key];
    if (before === undefined) throw new Error(`No setting called ${entry.key}.`);
    const value = otherValue(entry, before);

    await setControl(page, entry, value);
    expect.soft((await params(page))[entry.key], entry.key).toBe(value);
    if (entry.key !== 'out') {
      expect.soft(await probe(page), `${entry.label} changes nothing`).not.toEqual(baseline);
    }
    await setControl(page, entry, before);
    expect.soft(await probe(page), `${entry.label} doesn't go back`).toEqual(baseline);
  }
});

for (const mood of MOODS) {
  test(`the ${mood.name} mood sets exactly its own settings`, async ({ page }) => {
    // Every setting a mood can change gets a value no mood uses, then the mood is chosen.
    const odd: Record<string, number | string> = { mood: 'none' };
    for (const entry of SHOWN) {
      if (NOT_IN_MOODS.includes(entry.key)) continue;
      if (entry.type === 'range') odd[entry.key] = entry.min;
      if (entry.type === 'color') odd[entry.key] = '#010203';
    }
    await setParams(page, odd);
    const before = await params(page);
    await page.getByLabel('Mood preset').selectOption(mood.id);
    expect(await params(page)).toEqual({ ...before, ...mood.values, mood: mood.id });
    // And the panel shows the new values.
    const [key, value] = Object.entries(mood.values)[0] ?? [];
    await expect(page.locator(`#p-${key}`)).toHaveValue(String(value));
  });
}

test('choosing Sodium night gives the default settings and still matches the prototype', async ({
  page,
}) => {
  if (!DINER_BOOTH) throw new Error('Missing shot.');
  await setParams(page, { mood: 'none' });
  await page.getByLabel('Mood preset').selectOption('sodium-night');
  expect(await params(page)).toEqual({ ...DEFAULT_PARAMS, fov: DINER_BOOTH.fov });

  const golden = `data:image/png;base64,${readFileSync(`tests/golden/${DINER_BOOTH.id}.png`, 'base64')}`;
  const mean = await page.evaluate(
    async ({ module, shot, golden }) => {
      const town = window.__town;
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      if (!town || !canvas) throw new Error('The app has no test hooks.');
      town.fly.setView(shot);
      town.renderer.render(0, 0);
      // Read before awaiting anything: the preview can draw its own frame in the gap.
      const ours = canvas.toDataURL('image/png');
      const { compareWithGolden } = (await import(module)) as ParityFixture;
      return (await compareWithGolden(ours, golden)).mean;
    },
    { module: PARITY_MODULE, shot: DINER_BOOTH, golden },
  );
  for (const channel of mean) expect(channel).toBeLessThanOrEqual(3);
});

test('copied settings paste back exactly, camera included', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // Every setting away from its default.
  const changed: Record<string, number | string> = {};
  for (const entry of SHOWN) {
    if (entry.key === 'mood') changed.mood = 'rain-late';
    else changed[entry.key] = otherValue(entry, DEFAULT_PARAMS[entry.key as keyof typeof DEFAULT_PARAMS]);
  }
  await setParams(page, changed);
  const view = { p: [3.25, 1.4, -2.125] as [number, number, number], yaw: 0.8125, pitch: -0.0625 };
  await page.evaluate(
    ({ view, fov }) => window.__town?.fly.setView({ ...view, fov }),
    { view, fov: changed.fov as number },
  );
  const copied = await params(page);
  await page.getByRole('button', { name: 'Copy settings' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Settings copied.' })).toBeVisible();
  const text = await page.evaluate(() => navigator.clipboard.readText());

  // A fresh start, then paste.
  await page.reload();
  await page.waitForFunction(() => window.__town !== undefined);
  expect(await params(page)).not.toEqual(copied);
  await page.getByText('Paste settings').click();
  await page.getByLabel('Settings to paste').fill(text);
  await page.getByRole('button', { name: 'Apply' }).click();

  expect(await params(page)).toEqual(copied);
  const camera = await page.evaluate(() => window.__town?.fly.getView());
  expect(camera).toEqual({ ...view, fov: changed.fov });
  await expect(page.locator('#p-fog')).toHaveValue(String(changed.fog));
  await expect(page.locator('#screen')).toHaveAttribute('width', String(((changed.res as number) * 16) / 9));
});

test('Expand all opens every section and Collapse all folds them, Shots included', async ({ page }) => {
  const sections = page.locator('#rail details');
  const open = page.locator('#rail details[open]');
  const count = await sections.count();
  expect(count).toBeGreaterThan(8);
  await page.getByRole('button', { name: 'Expand all' }).click();
  await expect(open).toHaveCount(count);
  await page.getByRole('button', { name: 'Collapse all' }).click();
  await expect(open).toHaveCount(0);
  // One can still be opened on its own.
  await page.locator('summary', { hasText: 'Weather' }).click();
  await expect(open).toHaveCount(1);
});

test('pasting something that is not settings says so and changes nothing', async ({ page }) => {
  const before = await params(page);
  await page.getByText('Paste settings').click();
  await page.getByLabel('Settings to paste').fill('my shopping list');
  await page.getByRole('button', { name: 'Apply' }).click();
  await expect(page.getByRole('status').filter({ hasText: "doesn't look like copied settings" })).toBeVisible();
  expect(await params(page)).toEqual(before);
});
