import { expect, test, type Page } from '@playwright/test';
import type { CameraView } from '../../src/engine/camera';
import { openApp, watchForProblems } from './helpers';
import { cameraOf, holdUntil, setView, settled } from './on-foot';

/** Jumping (step 7.10b): about the whole town, and the Space and P keys. */

// Each opens its own page, so with more than one worker they can run at once.
test.describe.configure({ mode: 'parallel' });

const WALKING_MODULE = '/tests/e2e/fixtures/walking.ts';
type Walking = typeof import('./fixtures/walking');

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

/* ---------------------------------------------------------------- the town */

const pause = (page: Page) => page.getByRole('button', { name: 'Play or pause' }).click();

test('no fence can be jumped, from either side, walking or running', async ({ page }) => {
  test.setTimeout(150_000);
  await pause(page);
  const { pickets, boards, wire, over } = await page.evaluate(async (m) => ((await import(m)) as Walking).jumpAtEveryFence(), WALKING_MODULE);
  expect(pickets).toBeGreaterThan(20);
  expect(boards).toBeGreaterThan(8);
  expect(wire).toBeGreaterThan(150);
  expect(over).toEqual([]);
});

test('a bench and a picnic table are jumped onto', async ({ page }) => {
  await pause(page);
  const heights = await page.evaluate(async (m) => {
    const { jumpOnto } = (await import(m)) as Walking;
    return { bench: jumpOnto([41.2, -128.4]), table: jumpOnto([22, -70]) };
  }, WALKING_MODULE);
  expect(heights.bench).toBeCloseTo(0.48, 1);
  expect(heights.table).toBeCloseTo(0.79, 1);
});

test('jumping about from everywhere never ends in a wall, trapped or left hanging', async ({ page }) => {
  test.setTimeout(120_000);
  await pause(page);
  // With everything lying about, there's the most to land on and between.
  await page.evaluate(() => {
    Object.assign(window.__town?.params ?? {}, { clutter: 1, holiday: 'christmas' });
    window.__town?.drawAt(0);
  });
  const wander = await page.evaluate(async (m) => ((await import(m)) as Walking).wanderEverywhere(9, true), WALKING_MODULE);
  expect(wander.walks).toBeGreaterThan(1000);
  expect(wander.metres).toBeGreaterThan(20_000);
  expect(wander.inside).toEqual([]);
  expect(wander.stuck).toEqual([]);
  expect(wander.jumps).toEqual([]);
  // Onto cars and walls, but never up a building.
  expect(wander.highest[0]?.over, wander.highest[0]?.at).toBeLessThan(2);
  expect(wander.average).toBeLessThan(1);
});

test('every walk-in room can be jumped into and out of', async ({ page }) => {
  await pause(page);
  type At = readonly [x: number, z: number];
  const rooms: Record<string, { outside: At; inside: At[] }> = {
    diner: { outside: [4, 4], inside: [[4, 8.9], [-4.2, 9.3], [4, 8.9]] },
    laundromat: { outside: [-6.9, -4], inside: [[-6.9, -9.5], [-10.8, -10.6], [-6.9, -9.5]] },
    'gas store': { outside: [-153.9, 27], inside: [[-153.9, 32]] },
    motel: { outside: [-216, -16.2], inside: [[-222, -16.2]] },
    school: { outside: [8, 67], inside: [[8, 55.5], [-4.7, 55.5], [-4.7, 58], [-4.7, 55.5], [28, 55.5], [8, 55.5]] },
  };
  for (const [name, { outside, inside }] of Object.entries(rooms)) {
    for (const running of [false, true]) {
      const { short, p, jump, open, high } = await page.evaluate(
        async ({ m, outside, places, running }) => ((await import(m)) as Walking).walkTo(outside, places, running, true),
        { m: WALKING_MODULE, outside, places: [...inside, outside], running },
      );
      expect(short, `${name}, ${p}`).toBeLessThan(0.1);
      expect(jump, name).toBeLessThan(running ? 0.18 : 0.12);
      expect(open, name).toBeGreaterThan(running ? 0.9 : 0.98);
      // He really did jump, and stayed under the ceiling.
      expect(high, name).toBeGreaterThan(2.1);
      expect(high, name).toBeLessThan(2.95);
    }
  }
});

/* ---------------------------------------------------------------- the keys */

const STREET: CameraView = { p: [20, 1.62, 1.4], yaw: Math.PI / 2, pitch: 0, fov: 50 };
const play = (page: Page) => page.getByRole('button', { name: 'Play or pause' });

/** Notes the eye's height at every frame from now on. */
const watchHeight = (page: Page) =>
  page.evaluate(() => {
    const seen: number[] = [];
    (window as unknown as { heights: number[] }).heights = seen;
    const note = (): void => {
      seen.push(window.__town?.fly.getView().p[1] ?? 0);
      requestAnimationFrame(note);
    };
    note();
  });
const heights = (page: Page) => page.evaluate(() => (window as unknown as { heights: number[] }).heights);
const jumpsIn = (seen: readonly number[], ground: number): number => seen.filter((y, i) => y > ground + 0.01 && (seen[i - 1] ?? ground) <= ground + 0.01).length;

test('walking, Space jumps and P plays and pauses. Flying, both play and pause', async ({ page }) => {
  await setView(page, STREET);
  await expect(page.locator('#hint')).toContainText('P/Space play');
  await page.keyboard.press('p');
  await expect(play(page)).toHaveText('Play');
  await page.keyboard.press('Space');
  await expect(play(page)).toHaveText('Pause');
  expect((await cameraOf(page)).p).toEqual(STREET.p);

  await page.keyboard.press('v');
  await expect(page.locator('#hint')).toContainText('Space jump');
  await expect(page.locator('#hint')).toContainText('P play');
  const { p } = await settled(page);
  await watchHeight(page);
  await page.keyboard.press('Space');
  await expect(async () => expect(Math.max(...(await heights(page)))).toBeGreaterThan(p[1] + 0.35)).toPass();
  expect((await settled(page)).p).toEqual(p);
  expect(Math.max(...(await heights(page)))).toBeLessThan(p[1] + 0.51);
  // It played on all the while, and pauses with P. Paused, you still jump.
  await expect(play(page)).toHaveText('Pause');
  await page.keyboard.press('p');
  await expect(play(page)).toHaveText('Play');
  await watchHeight(page);
  await page.keyboard.press('Space');
  await expect(async () => expect(Math.max(...(await heights(page)))).toBeGreaterThan(p[1] + 0.35)).toPass();
  await expect(play(page)).toHaveText('Play');
  await settled(page);

  await page.keyboard.press('v');
  await page.keyboard.press('Space');
  await expect(play(page)).toHaveText('Pause');
  expect((await cameraOf(page)).p).toEqual(p);
});

test('after clicking Walk, Space jumps instead of pressing it, and held down it jumps once', async ({ page }) => {
  await setView(page, STREET);
  await page.locator('details[aria-label="Camera"]').evaluate((section: HTMLDetailsElement) => (section.open = true));
  const about = page.getByRole('group', { name: 'Getting about' });
  await about.getByRole('button', { name: 'Fly' }).click();
  await about.getByRole('button', { name: 'Walk' }).click();
  const { p } = await settled(page);
  const scrolled = () => page.locator('.rail').evaluate((rail) => rail.scrollTop);
  const before = await scrolled();
  await watchHeight(page);
  // Pressing again without letting go is what a held key sends.
  for (let i = 0; i < 25; i++) {
    await page.keyboard.down('Space');
    await page.waitForTimeout(60);
  }
  await page.keyboard.up('Space');
  await settled(page);
  expect(jumpsIn(await heights(page), p[1])).toBe(1);
  expect(await scrolled()).toBe(before);
  await expect(about.getByRole('button', { name: 'Walk' })).toHaveAttribute('aria-pressed', 'true');
});

test('W and Space get you onto a picnic table, and V leaves the camera up there, or in mid-air', async ({ page }) => {
  // North of the park's first picnic table, facing it.
  await setView(page, { p: [22, 1.6, -72.2], yaw: Math.PI, pitch: 0, fov: 55 });
  await page.keyboard.press('v');
  const ground = (await settled(page)).p[1];
  // From inside the page, so W is let go of on the very frame he's over the table.
  await page.evaluate(async () => {
    const fly = window.__town?.fly;
    if (!fly) throw new Error('The app has no test hooks.');
    const key = (type: string, code: string) => dispatchEvent(new KeyboardEvent(type, { code }));
    key('keydown', 'KeyW');
    while (fly.getView().p[2] < -70.15) {
      key('keydown', 'Space');
      await new Promise(requestAnimationFrame);
    }
    key('keyup', 'KeyW');
  });
  const up = await settled(page);
  expect(up.p[1] - ground).toBeCloseTo(0.79, 1);
  await page.keyboard.press('v');
  expect(await cameraOf(page)).toEqual(up);
  // Flying off works from there as from anywhere.
  await holdUntil(page, 'e', ([, y]) => y > up.p[1] + 0.2);

  await setView(page, STREET);
  await page.keyboard.press('v');
  await settled(page);
  const caught = await page.evaluate(async () => {
    const fly = window.__town?.fly;
    if (!fly) throw new Error('The app has no test hooks.');
    const press = (code: string) => dispatchEvent(new KeyboardEvent('keydown', { code }));
    press('Space');
    while (fly.getView().p[1] < 1.8) await new Promise(requestAnimationFrame);
    press('KeyV');
    return fly.getView();
  });
  expect(caught.p[1]).toBeGreaterThan(1.8);
  expect(await settled(page)).toEqual(caught);
});

test('Space does not jump during an export, over the town map or while typing, nor afterwards', async ({ page }) => {
  await setView(page, STREET);
  await page.keyboard.press('v');
  const before = await settled(page);
  await page.keyboard.press('m');
  await page.keyboard.press('Space');
  await page.keyboard.press('m');
  expect(await settled(page)).toEqual(before);

  await page.getByRole('button', { name: 'Rename Diner booth' }).click();
  await page.keyboard.press('Space');
  await page.keyboard.press('p');
  await page.keyboard.press('Escape');
  await expect(play(page)).toHaveText('Pause');
  expect(await settled(page)).toEqual(before);

  await page.getByRole('button', { name: 'Export loop' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
  await page.locator('#stage').click({ position: { x: 5, y: 5 } });
  await watchHeight(page);
  await page.keyboard.press('Space');
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeHidden();
  await settled(page);
  expect(jumpsIn(await heights(page), before.p[1])).toBe(0);
});
