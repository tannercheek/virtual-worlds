import { expect, test, type Page } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import type { ShotPerson } from '../../src/engine/person';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';
import { NO_MODELS_URL, isMissingPackWarning } from './no-models-server';

/** The person the owner places in a shot (step 7.5). */

const PIXELS_MODULE = '/tests/e2e/fixtures/pixels.ts';
const PLACING_MODULE = '/src/world/place-person.ts';
const RESTING_MODULE = '/tests/e2e/fixtures/resting.ts';
type Resting = typeof import('./fixtures/resting');
type Pixels = typeof import('./fixtures/pixels');
type Placing = typeof import('../../src/world/place-person');

const shot = (id: string): Shot => {
  const found = (builtinShots as Shot[]).find((candidate) => candidate.id === id);
  if (!found) throw new Error(`There's no built-in shot called ${id}.`);
  return found;
};

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
  await openPerson(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

const openPerson = (page: Page) => page.locator('details[aria-label="Person"]').evaluate((section: HTMLDetailsElement) => (section.open = true));

const placed = (page: Page) =>
  page.evaluate(() => {
    const { person, personPose, personResting, personX, personY, personZ, personFacing } = window.__town?.params ?? {};
    return { who: person, pose: personPose, p: [personX, personY, personZ], facing: personFacing, resting: personResting };
  });

async function goTo(page: Page, { id, area }: { id: string; area: string }): Promise<void> {
  await page.getByLabel('Area', { exact: true }).selectOption(area);
  await page.locator(`[data-shot="${id}"] .go`).click();
}

/** The page position of a spot in the picture, −1 to 1 across and up. */
async function spot(page: Page, x: number, y: number): Promise<[number, number]> {
  const box = await page.locator('#screen').boundingBox();
  if (!box) throw new Error('There is no picture.');
  return [box.x + (box.width * (x + 1)) / 2, box.y + (box.height * (1 - y)) / 2];
}

async function clickPicture(page: Page, x: number, y: number): Promise<void> {
  await page.mouse.click(...(await spot(page, x, y)));
}

/** How many pixels he changes, from where the camera is now. */
const pixelsOf = (page: Page) =>
  page.evaluate(async (module) => {
    const { readPixels, compare } = (await import(module)) as Pixels;
    const town = window.__town;
    const canvas = document.querySelector<HTMLCanvasElement>('#screen');
    if (!town || !canvas) throw new Error('The app has no test hooks.');
    const { person } = town.params;
    town.renderer.render(0.37, 0);
    const on = readPixels(canvas);
    town.params.person = 'off';
    town.renderer.render(0.37, 0);
    const off = readPixels(canvas);
    town.params.person = person;
    return compare(on, off).pixels;
  }, PIXELS_MODULE);

test('a click places him, a drag and the arrow keys turn him, and Esc gives the picture back', async ({ page }) => {
  await goTo(page, shot('across-the-street'));
  expect((await placed(page)).who).toBe('off');
  const button = page.locator('#placePerson');
  await button.click();
  await expect(button).toHaveText('Done');
  const camera = () => page.evaluate(() => window.__town?.fly.camera.rotation.y);
  const before = await camera();

  await clickPicture(page, 0.1, -0.35);
  const first = await placed(page);
  expect(first).toMatchObject({ who: 'hoodie', pose: 'standing', resting: 'breathing' });
  expect(await pixelsOf(page)).toBeGreaterThan(50);

  // Another click moves him and he keeps facing the way he was. A drag turns him.
  const [x, y] = await spot(page, -0.2, -0.5);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 100, y, { steps: 7 });
  await page.mouse.up();
  const second = await placed(page);
  expect(second.p).not.toEqual(first.p);
  // 100 pixels at 0.7° each, give or take what's left of a degree.
  const turned = ((second.facing ?? 0) - (first.facing ?? 0) + 360) % 360;
  expect(turned).toBeGreaterThanOrEqual(69);
  expect(turned).toBeLessThanOrEqual(70);

  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  expect((await placed(page)).facing).toBe(((second.facing ?? 0) + 5) % 360);
  // The camera never moved.
  expect(await camera()).toBe(before);

  await page.keyboard.press('Escape');
  await expect(button).toHaveText('Place person');
  await clickPicture(page, 0.4, -0.6);
  expect((await placed(page)).p).toEqual(second.p);
});

test('three saved views each keep their own person through a reload and a backup', async ({ page, browser }) => {
  test.setTimeout(120_000);
  const views: { from: string; who: string; pose: string; resting: string; click: [number, number] }[] = [
    { from: 'across-the-street', who: 'hoodie', pose: 'pockets', resting: 'still', click: [0.1, -0.35] },
    { from: 'motel-walkway-of-doors', who: 'suit', pose: 'looking-up', resting: 'shifting', click: [0.1, -0.3] },
    { from: 'park-bench-by-the-pond', who: 'hoodie', pose: 'sitting', resting: 'breathing', click: [0.04, -0.13] },
  ];
  const kept: { id: string; area: string; person: Awaited<ReturnType<typeof placed>> }[] = [];
  for (const [i, { from, who, pose, resting, click }] of views.entries()) {
    await goTo(page, shot(from));
    await page.locator('#placePerson').click();
    if (pose === 'sitting') {
      // Stood on the near bank first, then told to sit, then given the bench.
      await clickPicture(page, 0, -0.95);
      await page.locator('#p-personPose').selectOption(pose);
    }
    await clickPicture(page, ...click);
    await page.locator('#p-person').selectOption(who);
    await page.locator('#p-personPose').selectOption(pose);
    await page.locator('#p-personResting').selectOption(resting);
    await page.locator('#p-personFacing').fill(String(40 + i * 100));
    await page.getByRole('button', { name: 'Save this view' }).click();
    const id = `view-${i + 1}`;
    await expect(page.locator(`[data-shot="${id}"]`)).toBeVisible();
    const person = await placed(page);
    expect(person).toMatchObject({ who, pose, resting, facing: 40 + i * 100 });
    kept.push({ id, area: shot(from).area, person });
  }
  expect(new Set(kept.map(({ person }) => String(person.p))).size).toBe(3);

  const check = async (where: Page) => {
    await openPerson(where);
    for (const { id, area, person } of kept) {
      await goTo(where, { id, area });
      expect(await placed(where)).toEqual(person);
      expect(await pixelsOf(where)).toBeGreaterThan(5);
      // A built-in shot in between shows nobody.
      await goTo(where, shot('down-the-road'));
      expect((await placed(where)).who).toBe('off');
    }
  };
  await openApp(page);
  await check(page);

  const [backup] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Back up' }).click()]);
  const other = await browser.newPage();
  await openApp(other);
  await other.locator('#presetsFile').setInputFiles(await backup.path());
  await expect(other.locator('#presetsNote')).toContainText('Restored 3 shots');
  await check(other);
  await other.close();
});

test('shots without a person show nobody, and the overlook keeps a place for one at its wall', async ({ page }) => {
  const mesh = () => page.evaluate(() => window.__town?.scene.getObjectByName('person')?.visible ?? false);
  await goTo(page, shot('lakeside-overlook-with-car'));
  await page.evaluate(() => window.__town?.drawAt(0.37));
  expect(await mesh()).toBe(false);
  await page.locator('#p-person').selectOption('hoodie');
  await page.evaluate(() => window.__town?.drawAt(0.37));
  expect(await mesh()).toBe(true);
  expect((await placed(page)).p[0]).toBe(42.4);
  expect(await pixelsOf(page)).toBeGreaterThan(20);
  await goTo(page, shot('lakeside-lake-and-mountains'));
  expect((await placed(page)).who).toBe('off');
});

test('sitting needs a seat: the ground is refused, and getting up steps off the bench', async ({ page }) => {
  await goTo(page, shot('park-bench-by-the-pond'));
  await page.locator('#placePerson').click();
  await clickPicture(page, 0, -0.95);
  const stood = await placed(page);
  await page.locator('#p-personPose').selectOption('sitting');
  await expect(page.locator('body')).toContainText('Now click the seat of a bench');
  const waiting = await placed(page);
  await clickPicture(page, 0.6, -0.95);
  await expect(page.locator('body')).toContainText("There's nothing to sit on there.");
  expect(await placed(page)).toEqual(waiting);

  await clickPicture(page, 0.04, -0.13);
  const sat = await placed(page);
  expect(sat.pose).toBe('sitting');
  expect(sat.p).not.toEqual(stood.p);
  // On the front of the bench, whose middle is at z = -102.7.
  expect(sat.p[2]).toBeGreaterThan(-102.8);
  // The bench faces the pond, which is south of it (0°).
  expect(Math.min(sat.facing ?? 180, 360 - (sat.facing ?? 180))).toBeLessThanOrEqual(2);
  await page.locator('#p-personPose').selectOption('standing');
  const up = await placed(page);
  expect(up.p[1]).toBeLessThan((sat.p[1] ?? 0) - 0.25);
  expect(up.p[2]).toBeGreaterThan(sat.p[2] ?? 0);
});

test('he can be as close as you like, and the loop has no seam with him in it', async ({ page }) => {
  const result = await page.evaluate(
    async ({ module, view }) => {
      const { readPixels, compare } = (await import(module)) as Pixels;
      const town = window.__town;
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      if (!town || !canvas) throw new Error('The app has no test hooks.');
      town.fly.setView(view);
      const [x, , z] = view.p;
      Object.assign(town.params, { rain: 1, snow: 0.5, wind: 1, person: 'suit', personX: x + Math.sin(view.yaw + Math.PI) * 2, personY: 0, personZ: z + Math.cos(view.yaw + Math.PI) * 2 });
      const at = (t01: number) => {
        town.renderer.render(t01, 0);
        return readPixels(canvas);
      };
      const start = at(0);
      const end = at(1);
      town.params.person = 'off';
      return { seam: compare(start, end), him: compare(start, at(0)).pixels };
    },
    { module: PIXELS_MODULE, view: shot('across-the-street') },
  );
  expect(result.seam).toEqual({ pixels: 0, biggest: 0 });
  // Two metres off, he fills a good part of a picture that would have hidden him within 15 m.
  expect(result.him).toBeGreaterThan(2000);
});

test('he breathes and shifts his weight in every pose, and each loop joins', async ({ page }) => {
  test.setTimeout(120_000);
  const results = await page.evaluate(async (module) => ((await import(module)) as Resting).seams(), RESTING_MODULE);
  expect(results).toHaveLength(16);
  for (const { name, seam, midway } of results) {
    expect(seam, name).toEqual({ pixels: 0, biggest: 0 });
    expect(midway.pixels, name).toBeGreaterThan(200);
  }
});

test('Still is the picture he had before he could move, and Animation step holds him', async ({ page }) => {
  const { still, moving, held } = await page.evaluate(
    async (module) => ((await import(module)) as Resting).stillAndHeld(),
    RESTING_MODULE,
  );
  for (const difference of still) expect(difference).toEqual({ pixels: 0, biggest: 0 });
  expect(moving.pixels).toBeGreaterThan(200);
  expect(held).toEqual({ pixels: 0, biggest: 0 });
});

test('his feet stay planted, his seat stays put, and nothing goes further than DESIGN §13 allows', async ({ page }) => {
  const all = await page.evaluate(async (module) => ((await import(module)) as Resting).furthest(), RESTING_MODULE);
  expect(all).toHaveLength(8);
  for (const { name, breath, weight, slide, feet, seat } of all) {
    expect(slide, name).toBeLessThan(0.002);
    // A shoe bends a little over the instep as the shin above it tilts.
    expect(feet, name).toBeLessThan(0.005);
    expect(breath, name).toBeGreaterThan(0.015);
    expect(breath, name).toBeLessThan(0.05);
    if (name.includes('sitting')) {
      expect(seat, name).toBeLessThan(0.002);
      expect(weight, name).toBe(0);
    } else {
      expect(weight, name).toBeGreaterThan(0.03);
      expect(weight, name).toBeLessThan(0.1);
    }
  }
});

test('clicks answer quickly, whether they find a seat, nothing to sit on, or the ground', async ({ page }) => {
  const times = await page.evaluate(
    async ({ module, view }) => {
      const { placeAt } = (await import(module)) as Placing;
      const town = window.__town;
      if (!town) throw new Error('The app has no test hooks.');
      town.fly.setView(view);
      town.drawAt(0);
      const clicks = [
        { pose: 'sitting', at: { x: 0.04, y: -0.13 } },
        { pose: 'sitting', at: { x: 0.6, y: -0.95 } },
        { pose: 'standing', at: { x: 0.6, y: -0.95 } },
      ] as const;
      return clicks.map(({ pose, at }) => {
        const start = performance.now();
        const found = placeAt(town.scene, town.fly.camera, at, { pose, facing: 0 });
        return { found: found !== undefined, ms: performance.now() - start };
      });
    },
    { module: PLACING_MODULE, view: shot('park-bench-by-the-pond') },
  );
  test.info().annotations.push({ type: 'ms', description: times.map(({ ms }) => ms.toFixed(0)).join(', ') });
  expect(times.map(({ found }) => found)).toEqual([true, false, true]);
  for (const { ms } of times) expect(ms).toBeLessThan(1500);
});

test('without any packs, the stand-in is there in his place, with no errors', async ({ page }) => {
  await page.goto(NO_MODELS_URL);
  await page.waitForFunction(() => window.__town !== undefined);
  await openPerson(page);
  await goTo(page, shot('across-the-street'));
  await page.locator('#placePerson').click();
  await clickPicture(page, 0.1, -0.35);
  for (const pose of ['standing', 'pockets', 'looking-up'] satisfies ShotPerson['pose'][]) {
    await page.locator('#p-personPose').selectOption(pose);
    expect((await placed(page)).pose).toBe(pose);
  }
  await page.evaluate(() => window.__town?.drawAt(0));
  expect(await page.evaluate(() => window.__town?.scene.getObjectByName('person')?.visible)).toBe(true);
  // The missing packs are said once each, and nothing else goes wrong.
  expect(problems.filter((problem) => problem.includes('Modular Men'))).toHaveLength(1);
  problems = problems.filter((problem) => !isMissingPackWarning(problem));
});
