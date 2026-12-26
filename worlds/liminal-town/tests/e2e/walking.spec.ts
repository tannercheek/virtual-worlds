import { expect, test, type Page } from '@playwright/test';
import type { CameraView } from '../../src/engine/camera';
import type { Shot } from '../../src/engine/io';
import { onMap } from '../../src/ui/map-view';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';
import { cameraOf, hold, holdUntil, setView, settled } from './on-foot';

/** Walking about the town (step 7.10): walls, roads, doors, and the V key. */

// Each opens its own page, so with more than one worker they can run at once.
test.describe.configure({ mode: 'parallel' });

const WALKING_MODULE = '/tests/e2e/fixtures/walking.ts';
type Walking = typeof import('./fixtures/walking');
const PIXELS_MODULE = '/tests/e2e/fixtures/pixels.ts';
type Pixels = typeof import('./fixtures/pixels');

const IN_TOWN = (builtinShots as Shot[]).filter(({ p }) => onMap(p[0], p[2]));

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

type At = readonly [x: number, z: number];
const walk = (page: Page, from: At, places: readonly At[], running = false) =>
  page.evaluate(
    async ({ module, from, places, running }) => ((await import(module)) as Walking).walkTo(from, places, running),
    { module: WALKING_MODULE, from, places, running },
  );

/* ---------------------------------------------------------------- the town */

test("no building's wall can be walked through", async ({ page }) => {
  test.slow();
  const { tries, buildings, through } = await page.evaluate(async (m) => ((await import(m)) as Walking).intoEveryWall(), WALKING_MODULE);
  expect(tries).toBeGreaterThan(1200);
  // Every building was walked up to from somewhere.
  expect(buildings).toEqual([]);
  expect(through).toEqual([]);
});

test('no fence can be walked through, nor any parked car', async ({ page }) => {
  test.slow();
  const { tries, through } = await page.evaluate(async (m) => ((await import(m)) as Walking).intoEveryFence(), WALKING_MODULE);
  expect(tries).toBeGreaterThan(150);
  expect(through).toEqual([]);

  const cars: Record<string, At> = {
    lakeside: [56.2, -325.5],
    'behind the shops': [79.5, -32.5],
    'car park': [-81.25, 31.75],
    'motel sedan': [-215.15, -19],
    'motel pickup': [-214, -31.8],
    garages: [-77.5, -140.2],
  };
  for (const [name, at] of Object.entries(cars)) {
    const nearest = await page.evaluate(async ({ m, at }) => ((await import(m)) as Walking).towards([at[0], at[1]]), { m: WALKING_MODULE, at });
    // Half a narrow car's width, and half the walker's.
    expect(nearest, name).toBeGreaterThan(0.9);
  }
});

test('the length of every road, the eye stays 1.6 m up', async ({ page }) => {
  test.slow();
  const roads = await page.evaluate(async (m) => ((await import(m)) as Walking).alongEveryRoad(), WALKING_MODULE);
  expect(roads.map(({ id }) => id)).toEqual(['main', 'elm', 'lake', 'maple']);
  for (const { id, short, metres, off } of roads) {
    expect(short, `${id}, ${metres.toFixed(0)} m`).toBeLessThan(0.1);
    expect(off, id).toBeLessThan(0.05);
  }
});

for (const [setting, look] of Object.entries({
  'as the app starts': {},
  'with everything lying about': { clutter: 1, holiday: 'christmas' },
})) {
  test(`every walk-in room can be walked into and out of, ${setting}`, async ({ page }) => {
    await page.evaluate((values) => {
      Object.assign(window.__town?.params ?? {}, values);
      window.__town?.drawAt(0);
    }, look);
    const rooms: Record<string, { outside: At; inside: At[] }> = {
      diner: { outside: [4, 4], inside: [[4, 8.9], [-4.2, 9.3], [4, 8.9]] },
      laundromat: { outside: [-6.9, -4], inside: [[-6.9, -9.5], [-10.8, -10.6], [-6.9, -9.5]] },
      'gas store, one door': { outside: [-154.4, 27], inside: [[-154.4, 32]] },
      'gas store, down the middle': { outside: [-153.9, 27], inside: [[-153.9, 32]] },
      motel: { outside: [-216, -16.2], inside: [[-222, -16.2]] },
      // Down the corridor both ways, and into the classroom.
      school: { outside: [8, 67], inside: [[8, 55.5], [-4.7, 55.5], [-4.7, 58], [-4.7, 55.5], [28, 55.5], [8, 55.5]] },
    };
    for (const [name, { outside, inside }] of Object.entries(rooms)) {
      const last = inside.at(-1) ?? outside;
      const goingIn = await walk(page, outside, inside);
      expect(goingIn.short, `into: ${name}, ${goingIn.p}`).toBeLessThan(0.1);
      expect(Math.hypot(goingIn.p[0] - last[0], goingIn.p[2] - last[1])).toBeLessThan(0.1);
      const andOut = await walk(page, outside, [...inside, outside]);
      expect(andOut.short, `out of: ${name}, ${andOut.p}`).toBeLessThan(0.1);
      // No lurch on the doorstep, and never through a shut door.
      expect(andOut.jump, name).toBeLessThan(0.05);
      expect(Math.min(goingIn.open, andOut.open), name).toBeGreaterThan(0.98);
      const ranIn = await walk(page, outside, inside, true);
      expect(ranIn.short, `running into: ${name}, ${ranIn.p}`).toBeLessThan(0.1);
      expect(ranIn.open, `running into: ${name}`).toBeGreaterThan(0.9);
    }
  });
}

test('from the diner to the lake, by way of the motel', async ({ page }) => {
  test.slow();
  const walked = await walk(
    page,
    [-3, 9.3],
    [
      [4, 8.9], [4, 5.5], [4, 2], [-34, 2], [-200, 2], [-214, -9], [-214, -16.2], [-222, -16.2], [-214, -16.2], [-214, -9],
      [-200, 2], [-37, 2], [-37, -200], [-36, -209], [-30, -222], [-12, -236], [10, -244], [28, -256], [38, -274], [40, -292], [40, -306], [45, -328],
    ],
    true,
  );
  // He ends up leaning on the lake wall.
  expect(walked.p[0]).toBeCloseTo(45, 0);
  expect(walked.p[2]).toBeGreaterThan(-329.6);
  expect(walked.p[2]).toBeLessThan(-327.9);
  expect(walked.low).toBeGreaterThan(1.5);
  expect(walked.high).toBeLessThan(1.85);
});

test('the lake and the pond stop you, and the footbridge is the way over', async ({ page }) => {
  const shore = await walk(page, [-100, -300], [[-100, -400]]);
  expect(shore.short).toBeGreaterThan(30);
  const pond = await walk(page, [18, -89], [[18, -100]]);
  expect(pond.p[2]).toBeGreaterThan(-94.5);
  const over = await walk(page, [29.2, -88.5], [[28.8, -91.5], [28.8, -101.4], [29.3, -104.5]]);
  expect(over.short, String(over.p)).toBeLessThan(0.1);
  expect(over.high).toBeGreaterThan(1.95);
});

test('from every shot you stand up beside it and can set off', async ({ page }) => {
  test.slow();
  const from = await page.evaluate(async ({ m, shots }) => ((await import(m)) as Walking).fromEveryShot(shots), { m: WALKING_MODULE, shots: IN_TOWN });
  expect(from).toHaveLength(IN_TOWN.length);
  expect(from.filter(({ inTheWalls }) => inTheWalls)).toEqual([]);
  // The booth, the bed and the desk are the furthest from open floor.
  expect(from.filter(({ aside }) => aside > 1.3)).toEqual([]);
  expect(from.filter(({ got }) => got < 0.9)).toEqual([]);
  // Four floors up, that's where you stay.
  expect(from.find(({ id }) => id === 'apartments-crt-desk')?.height).toBeCloseTo(8.4 + 1.6, 1);
});

test('wandering from everywhere never ends in a wall, under the ground or stuck', async ({ page }) => {
  test.setTimeout(120_000);
  const wander = await page.evaluate(async (m) => ((await import(m)) as Walking).wanderEverywhere(9), WALKING_MODULE);
  expect(wander.walks).toBeGreaterThan(1000);
  expect(wander.metres).toBeGreaterThan(20_000);
  expect(wander.inside).toEqual([]);
  expect(wander.stuck).toEqual([]);
  expect(wander.jumps).toEqual([]);
  // A frame is 16 ms, and most of it is for drawing.
  expect(wander.average).toBeLessThan(1);
});

for (const holiday of ['', 'christmas']) {
  test(`every door swings open without anything round it changing${holiday && ', at Christmas'}`, async ({ page }) => {
    test.slow();
    await page.evaluate((holiday) => {
      Object.assign(window.__town?.params ?? {}, holiday ? { holiday, clutter: 1 } : {});
      window.__town?.drawAt(0);
    }, holiday);
    const doors = await page.evaluate(async (m) => ((await import(m)) as Walking).everyDoor(), WALKING_MODULE);
    expect(doors).toHaveLength(10);
    // Wreath, bow and curtain included.
    expect(await page.evaluate(async (m) => ((await import(m)) as Walking).leftInDoorways(), WALKING_MODULE)).toEqual([]);
    expect(await page.evaluate(async (m) => ((await import(m)) as Walking).rebuiltAroundADoor(), WALKING_MODULE)).toEqual({ open: 0, shut: 0 });
    for (const { id, way, changed, jolt, opened, whole } of doors) {
      // The light on the wall round a painted door shifts by a shade. Nothing jumps.
      expect(changed, `${id} ${way}`).toBeLessThan(0.15);
      expect(jolt, `${id} ${way}`).toBeLessThan(0.001);
      expect(opened, `${id} ${way}`).toBeGreaterThan(0.004);
      // Not a triangle of the town is any different afterwards.
      expect(whole, `${id} ${way}`).toBe(true);
    }
  });
}

/* ---------------------------------------------------------------- the controls */

test('a door opens for you, stays open in a still, and is shut for a shot and for flying', async ({ page }) => {
  test.slow();
  const share = () => page.evaluate(() => window.__town?.walker.doors.ajar.map(({ door, share }) => [door.id, share]) ?? []);
  /** How many values differ from the same view with every door shut. */
  const unlike = () =>
    page.evaluate(async (m) => {
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      if (!canvas) throw new Error('There is no picture.');
      const { readPixels } = (await import(m)) as Pixels;
      // Drawn as a still or a loop's frame is.
      window.__town?.drawAt(0.3);
      const now = Uint8Array.from(readPixels(canvas));
      window.__town?.drawAt(0.3, []);
      const shut = readPixels(canvas);
      return now.reduce((sum, value, i) => sum + (value === shut[i] ? 0 : 1), 0);
    }, PIXELS_MODULE);
  await setView(page, { p: [4, 1.75, 2], yaw: Math.PI, pitch: 0, fov: 55 });
  await page.keyboard.press('v');
  await settled(page);
  expect(await share()).toEqual([]);
  await holdUntil(page, 'w', ([, , z]) => z > 4.6);
  await expect(async () => expect(await share()).toEqual([['diner', 1]])).toPass();
  await settled(page);
  expect(await unlike()).toBeGreaterThan(1000);

  // A shot is as it was framed, with the door shut.
  await page.locator('[data-shot="diner-from-outside"] .go').click();
  await expect(async () => expect(await share()).toEqual([])).toPass();
  expect(await unlike()).toBe(0);

  await setView(page, { p: [4, 1.75, 4.6], yaw: Math.PI, pitch: 0, fov: 55 });
  await holdUntil(page, 'w', ([, , z]) => z > 4.8);
  await expect(async () => expect(await share()).toEqual([['diner', 1]])).toPass();
  await settled(page);
  await page.keyboard.press('v');
  // At once in anything saved, and in a moment on screen.
  expect(await unlike()).toBe(0);
  await expect(async () => expect(await share()).toEqual([])).toPass();
});

const STREET: CameraView = { p: [20, 9, 1.4], yaw: Math.PI / 2, pitch: -0.7, fov: 50 };

test('V walks and flies, and going back to flying leaves the camera where it is', async ({ page }) => {
  await setView(page, STREET);
  await expect(page.locator('#hint')).toContainText('Q/E down/up');
  await page.keyboard.press('v');
  await expect(page.locator('#hint')).toContainText('WASD walk');
  const down = await cameraOf(page);
  expect(down.p[0]).toBe(20);
  expect(down.p[1]).toBeCloseTo(1.62, 2);
  expect(down.p[2]).toBe(1.4);
  expect({ yaw: down.yaw, pitch: down.pitch, fov: down.fov }).toEqual({ yaw: STREET.yaw, pitch: 0, fov: 50 });

  // Looking at the ground, W still walks on the level. Q and E do nothing.
  await setView(page, { ...down, pitch: -0.7 });
  await holdUntil(page, 'w', ([x]) => x < 19.5);
  await hold(page, ['e'], 400);
  const on = await settled(page);
  expect(on.p[1]).toBeCloseTo(1.62, 2);

  await page.keyboard.press('v');
  await expect(page.locator('#hint')).toContainText('Q/E down/up');
  expect(await cameraOf(page)).toEqual(on);
  await holdUntil(page, 'e', ([, y]) => y > on.p[1] + 0.2);
});

test('the Camera section has the same choice, the wheel walks, and a wall stops it', async ({ page }) => {
  // Facing the diner's window from the sidewalk.
  await setView(page, { p: [-3, 1.75, 5.5], yaw: Math.PI, pitch: 0, fov: 55 });
  await page.locator('details[aria-label="Camera"]').evaluate((section: HTMLDetailsElement) => (section.open = true));
  const about = page.getByRole('group', { name: 'Getting about' });
  await about.getByRole('button', { name: 'Walk' }).click();
  await expect(about.getByRole('button', { name: 'Walk' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#screen').hover();
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, -120);
  await expect(async () => expect((await cameraOf(page)).p[2]).toBeGreaterThan(6.5)).toPass();
  const { p } = await settled(page);
  expect(p[2]).toBeLessThan(6.71);
  await about.getByRole('button', { name: 'Fly' }).click();
  await expect(about.getByRole('button', { name: 'Fly' })).toHaveAttribute('aria-pressed', 'true');
  expect((await cameraOf(page)).p).toEqual(p);
});

test('a shot opened while walking stays as it was framed until you set off', async ({ page }) => {
  await page.keyboard.press('v');
  await page.locator('[data-shot="diner-booth"] .go').click();
  await page.waitForTimeout(400);
  const booth = IN_TOWN.find(({ id }) => id === 'diner-booth');
  const { p, yaw, pitch, fov } = await cameraOf(page);
  expect({ p, yaw, pitch, fov }).toEqual({ p: booth?.p, yaw: booth?.yaw, pitch: booth?.pitch, fov: booth?.fov });
  await hold(page, ['a'], 500);
  expect((await settled(page)).p[1]).toBeCloseTo(1.75, 2);
});

test('standing still draws the same picture as flying, and the bob is never kept', async ({ page }) => {
  test.slow();
  const frame = () =>
    page.evaluate(async (m) => {
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      if (!canvas) throw new Error('There is no picture.');
      // Loaded first: nothing may come between drawing and reading, or the preview draws again.
      const { readPixels } = (await import(m)) as Pixels;
      window.__town?.drawAt(0.3);
      return Array.from(readPixels(canvas));
    }, PIXELS_MODULE);
  await setView(page, { p: [20, 1.62, 1.4], yaw: 1.5, pitch: 0, fov: 50 });
  await page.keyboard.press('v');
  await hold(page, ['w'], 500);
  // Still walking: the camera's own height never bobs, so a view saved now is level.
  await page.keyboard.down('w');
  const heights = await page.evaluate(async () => {
    const seen: number[] = [];
    for (let i = 0; i < 12; i++) {
      await new Promise(requestAnimationFrame);
      seen.push(window.__town?.fly.getView().p[1] ?? 0);
    }
    return seen;
  });
  await page.keyboard.up('w');
  for (const height of heights) expect(height).toBeCloseTo(1.62, 1);
  const there = await settled(page);
  const walking = await frame();
  await page.keyboard.press('v');
  expect(await cameraOf(page)).toEqual(there);
  expect((await frame()).filter((value, i) => value !== walking[i])).toHaveLength(0);
});

test('typing a V does nothing, and an export refuses it', async ({ page }) => {
  await page.getByRole('button', { name: 'Rename Diner booth' }).click();
  await page.keyboard.press('v');
  await expect(page.locator('#hint')).toContainText('Q/E down/up');
  await page.keyboard.press('Escape');

  const before = await cameraOf(page);
  await page.getByRole('button', { name: 'Export loop' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
  await page.locator('#stage').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('v');
  await expect(page.locator('.toast')).toHaveText('Wait for the export to finish first.');
  expect(await cameraOf(page)).toEqual(before);
  await page.getByRole('button', { name: 'Cancel' }).click();
});
