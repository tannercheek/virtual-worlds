import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { readZip } from '../files';
import { openApp, watchForProblems } from './helpers';

/* Camera moves (PLAN 7.2, SPEC §6.9). */

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const CAMERA_MOVE_MODULE = '/tests/e2e/fixtures/camera-move.ts';
type CameraMoveFixture = typeof import('./fixtures/camera-move');

const NOTHING = { pixels: 0, biggest: 0 };
const SHOTS = builtinShots as Shot[];

function shotCalled(id: string): Shot {
  const shot = SHOTS.find((candidate) => candidate.id === id);
  if (!shot) throw new Error(`There's no built-in shot called ${id}.`);
  return shot;
}

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

// A street in the open, a room with a wall of windows, a tight walkway, and water.
for (const id of ['down-the-road', 'diner-booth', 'motel-walkway-of-doors', 'lakeside-overlook-with-car']) {
  test(`${id}: Off changes nothing, and every move at its largest loops without a seam`, async ({ page }) => {
    test.setTimeout(90_000);
    const shot = shotCalled(id);
    const { off, seams } = await page.evaluate(
      async ({ module, shot }) => {
        const fixture = (await import(module)) as CameraMoveFixture;
        return { off: fixture.offAgainstBefore(shot), seams: fixture.seams(shot) };
      },
      { module: CAMERA_MOVE_MODULE, shot },
    );
    expect(off).toEqual(off.map(() => NOTHING));
    expect(seams).toHaveLength(5);
    for (const { move, seam, start, moved, putBack, sameLights } of seams) {
      expect(seam, move).toEqual(NOTHING);
      expect(start, move).toEqual(NOTHING);
      expect(moved.pixels, move).toBeGreaterThan(200);
      expect(putBack, move).toBe(true);
      expect(sameLights, move).toBe(true);
    }
  });
}

test('no move takes the camera into anything, from any built-in shot', async ({ page }) => {
  test.setTimeout(120_000);
  // With the most clutter and the decorations out, which the moves themselves don't look at.
  const { paths, seesWalls } = await page.evaluate(
    async ({ module, shots, towardsWindow }) => {
      const fixture = (await import(module)) as CameraMoveFixture;
      return {
        seesWalls: fixture.blockedAhead(towardsWindow, 2.4),
        paths: fixture.paths(shots, { clutter: 1, holiday: 'christmas' }),
      };
    },
    { module: CAMERA_MOVE_MODULE, shots: SHOTS, towardsWindow: shotCalled('apartments-high-window') },
  );
  // Or the check would pass by never seeing anything.
  expect(seesWalls).toBe(true);
  expect(paths).toHaveLength(SHOTS.length * 5);
  expect(paths.filter(({ hits }) => hits.length > 0)).toEqual([]);
  // Every shot has room for every move.
  expect(paths.filter(({ furthest }) => furthest < 0.03)).toEqual([]);
});

test('where the camera is depends only on the place in the loop, the shot and the move', async ({ page }) => {
  const [plain, other] = await page.evaluate(
    async ({ module, shot }) => {
      const fixture = (await import(module)) as CameraMoveFixture;
      const move = { kind: 'crane', amount: 3, cycles: 2 } as const;
      const first = fixture.track(shot, move, {}, [0.1, 0.35, 0.8]);
      const settings = { clutter: 1, holiday: 'christmas', rain: 1, wind: 1, snap: 3, mood: 'rain-late', person: 'suit' };
      // Other places first, in another order.
      const again = fixture.track(shot, move, settings, [0.6, 0.8, 0.1, 0.35]);
      return [first, [again[2], again[3], again[1]]];
    },
    { module: CAMERA_MOVE_MODULE, shot: shotCalled('motel-walkway-of-doors') },
  );
  expect(other).toEqual(plain);
});

// ---------------------------------------------------------------- shots and the panel

const move = (page: Page) => page.locator('#p-camMove');
const open = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

async function setMove(page: Page, kind: string, amount: string, cycles: string): Promise<void> {
  await page.getByText('Camera', { exact: true }).click();
  await move(page).selectOption(kind);
  await page.locator('#p-camAmt').fill(amount);
  await page.locator('#p-camCycles').fill(cycles);
}

test('a built-in shot keeps a move, others stay still, and Reset takes it off', async ({ page }) => {
  await open(page, 'Down the road');
  const keep = page.getByRole('button', { name: 'Keep this move for Down the road' });
  await expect(page.getByRole('button', { name: 'Keep it still for Down the road' })).toBeDisabled();
  await setMove(page, 'dolly', '1.5', '2');
  await keep.click();
  await expect(page.locator('.shot-move')).toContainText('Dolly in and back, amount 1.5, 2 per loop');
  await expect(keep).toBeDisabled();
  await page.locator('.shot-editor').screenshot({ path: 'tests/artifacts/camera-move-strip.png' });

  await open(page, 'Intersection');
  await expect(move(page)).toHaveValue('off');
  // A mood never changes the move.
  await move(page).selectOption('truck');
  await page.locator('#p-mood').selectOption('rain-late');
  await expect(move(page)).toHaveValue('truck');

  await openApp(page);
  await open(page, 'Down the road');
  await expect(move(page)).toHaveValue('dolly');
  await expect(page.locator('#p-camAmt')).toHaveValue('1.5');
  await expect(page.locator('#p-camCycles')).toHaveValue('2');

  await page.getByRole('button', { name: 'Reset Down the road' }).click();
  await expect(page.locator('.shot-move')).toContainText('Still camera');
});

test('a saved view keeps its move, and saves where the camera stands, not where the move has it', async ({ page }) => {
  await open(page, 'Down the road');
  await setMove(page, 'truck', '3', '1');
  await page.locator('#scrub').fill('250');
  await page.getByRole('button', { name: 'Save this view' }).click();
  await expect(page.locator('#shotsNote')).toContainText('Saved "View 1"');
  const saved = await page.evaluate(async () => {
    const module = '/src/engine/io.ts';
    return ((await import(module)) as typeof import('../../src/engine/io')).getShots();
  });
  const { p, yaw } = shotCalled('down-the-road');
  expect(saved).toMatchObject([{ p, yaw, move: { kind: 'truck', amount: 3, cycles: 1 } }]);

  await expect(page.getByRole('button', { name: 'Keep this move for View 1' })).toBeDisabled();
  await move(page).selectOption('off');
  await page.getByRole('button', { name: 'Keep it still for View 1' }).click();
  await open(page, 'Intersection');
  await open(page, 'View 1');
  await expect(move(page)).toHaveValue('off');
});

test('the panel says when a move was made smaller to fit', async ({ page }) => {
  const note = page.locator('#moveNote');
  await open(page, 'Down the road');
  await setMove(page, 'dolly', '3', '1');
  await expect(note).toBeHidden();
  await page.getByLabel('Area', { exact: true }).selectOption('apartments');
  await page.locator('[data-shot="apartments-high-window"] .go').click();
  await move(page).selectOption('dolly');
  await expect(note).toHaveText(/^Made smaller here \(\d+%\)/);
  await move(page).selectOption('off');
  await expect(note).toBeHidden();
});

test('an exported loop carries the move, and its settings say which', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, 'Down the road');
  await setMove(page, 'handheld', '3', '1');
  await page.locator('#p-loop').fill('2');
  await page.locator('#p-out').selectOption('1080');
  // Only the camera moves: no grain, wind or flicker.
  await page.evaluate(() => {
    Object.assign(window.__town?.params ?? {}, { grain: 0, wind: 0, lampFlicker: 0, signs: 0, interiorFlicker: 0 });
  });
  const [download] = await Promise.all([
    page.waitForEvent('download', { timeout: 180_000 }),
    page.getByRole('button', { name: 'Export loop' }).click(),
  ]);
  // The name still knows which shot this is.
  expect(download.suggestedFilename()).toContain('_down-the-road_');
  const entries = readZip(new Uint8Array(await readFile(await download.path())));
  const frames = entries.filter((entry) => entry.name.endsWith('.png')).map((entry) => Buffer.from(entry.data));
  expect(frames).toHaveLength(48);
  expect(frames[0]?.equals(frames[12] ?? Buffer.alloc(0))).toBe(false);
  const render = entries.find((entry) => entry.name.endsWith('render.json'));
  const { p } = shotCalled('down-the-road');
  expect(JSON.parse(new TextDecoder().decode(render?.data))).toMatchObject({
    snapshot: { settings: { camMove: 'handheld', camAmt: 3, camCycles: 1 }, camera: { p } },
  });
});
