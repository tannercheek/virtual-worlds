import { expect, test, type Page } from '@playwright/test';
import type { CameraView } from '../../src/engine/camera';
import type { Shot } from '../../src/engine/io';
import { TOWN_AREA, onMap, toMap, toTown, viewOf } from '../../src/ui/map-view';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';

/* The town map (step 7.4): M, a click on a spot, and a click on a shot's mark. */

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const TOWN_MAP_MODULE = '/tests/e2e/fixtures/town-map.ts';
type TownMapFixture = typeof import('./fixtures/town-map');

const SHOTS = builtinShots as Shot[];
const IN_TOWN = SHOTS.filter(({ p }) => onMap(p[0], p[2]));

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

const map = (page: Page) => page.getByRole('dialog', { name: 'Town map' });
const mark = (page: Page, id: string) => map(page).locator(`.mark[data-shot="${id}"]`);

async function openMap(page: Page): Promise<void> {
  await page.keyboard.press('m');
  await expect(map(page)).toBeVisible();
}

function cameraOf(page: Page): Promise<CameraView> {
  return page.evaluate(() => {
    const view = window.__town?.fly.getView();
    if (!view) throw new Error('The app has no test hooks.');
    return view;
  });
}

/** The map's box, measured as the app does: whole pixels across and down. */
function field(page: Page): Promise<{ x: number; y: number; width: number; height: number }> {
  return page.locator('.map-field').evaluate((element) => {
    const { x, y } = element.getBoundingClientRect();
    return { x, y, width: element.clientWidth, height: element.clientHeight };
  });
}

/** Clicks the pixel nearest a place in the town, and says exactly where that pixel is. */
async function clickTown(page: Page, x: number, z: number): Promise<{ x: number; z: number }> {
  const box = await field(page);
  const view = viewOf(TOWN_AREA, box);
  const at = toMap(view, box, x, z);
  const [px, py] = [Math.round(box.x + at.x), Math.round(box.y + at.y)];
  await page.mouse.click(px, py);
  await expect(map(page)).toBeHidden();
  return toTown(view, box, { x: px - box.x, y: py - box.y });
}

/**
 * Zooms in on a place until the mark over it has moved aside. The place itself stays at the
 * same pixel, so `clickTown` still finds it.
 */
async function zoomInOn(page: Page, x: number, z: number, covering: string): Promise<void> {
  const box = await field(page);
  const at = toMap(viewOf(TOWN_AREA, box), box, x, z);
  const [px, py] = [Math.round(box.x + at.x), Math.round(box.y + at.y)];
  await page.mouse.move(px, py);
  await page.mouse.wheel(0, -500);
  await expect(async () => {
    const covers = await mark(page, covering).boundingBox();
    if (!covers) throw new Error(`${covering} has no mark.`);
    expect(Math.hypot(covers.x + covers.width / 2 - px, covers.y + covers.height / 2 - py)).toBeGreaterThan(25);
  }).toPass();
}

const groundUnder = (page: Page, p: CameraView['p']) =>
  page.evaluate(
    async ({ module, p }) => ((await import(module)) as TownMapFixture).groundUnder([p[0], p[1], p[2]]),
    { module: TOWN_MAP_MODULE, p },
  );

test('M opens and closes it, Escape closes it, and typing an M does neither', async ({ page }) => {
  await openMap(page);
  await expect(map(page)).toBeFocused();
  await page.keyboard.press('m');
  await expect(map(page)).toBeHidden();
  await openMap(page);
  await page.keyboard.press('Escape');
  await expect(map(page)).toBeHidden();
  await openMap(page);
  await map(page).getByRole('button', { name: 'Close' }).click();
  await expect(map(page)).toBeHidden();

  await page.getByRole('button', { name: 'Rename Diner booth' }).click();
  await page.keyboard.press('m');
  await expect(map(page)).toBeHidden();
});

test('a click on open ground lands there exactly, 1.6 m above it, looking the same way', async ({ page }) => {
  test.slow();
  await page.evaluate(() => window.__town?.fly.setView({ p: [0, 9, 0], yaw: 0.7, pitch: -0.9, fov: 48 }));
  // Main St, Elm St's sidewalk, the school's lot, the hill the power lines cross, Maple Ct, the lake.
  for (const [x, z] of [[100, 1], [-30.5, 30], [5, 78], [100, -192], [170, 40], [60, -342]] as const) {
    await openMap(page);
    const spot = await clickTown(page, x, z);
    const { p, yaw, pitch, fov } = await cameraOf(page);
    expect(p[0]).toBeCloseTo(spot.x, 6);
    expect(p[2]).toBeCloseTo(spot.z, 6);
    expect(p[1] - (await groundUnder(page, p)), `${x}, ${z}`).toBeCloseTo(1.6, 2);
    expect({ yaw, pitch, fov }).toEqual({ yaw: 0.7, pitch: 0, fov: 48 });
  }
});

test('a click on a building lands outside its door, facing it', async ({ page }) => {
  for (const { at, door, yaw, under } of [
    // The diner's door is on Main St's south side, so the camera looks south.
    { at: [-5, 16.2], door: [4, 3], yaw: Math.PI },
    // The laundromat's three shots cover it until the map is zoomed in (step 7.7).
    { at: [-8, -17.5], door: [-6.9, -3], yaw: 0, under: 'laundromat-dryers' },
    // The motel's west wing: the door of the room that was clicked, number 4.
    { at: [-224, -27], door: [-216, -25.8], yaw: Math.PI / 2 },
  ] as { at: [number, number]; door: [number, number]; yaw: number; under?: string }[]) {
    await openMap(page);
    if (under) await zoomInOn(page, at[0], at[1], under);
    await clickTown(page, at[0], at[1]);
    const view = await cameraOf(page);
    // Within a step of it, if something such as a chair or a lamp post was in the way.
    expect(Math.hypot(view.p[0] - door[0], view.p[2] - door[1]), JSON.stringify(view.p)).toBeLessThan(1.1);
    expect(Math.cos(view.yaw - yaw)).toBeCloseTo(1, 6);
    expect(view.pitch).toBe(0);
  }
});

test('nowhere in the town does a click land inside something', async ({ page }) => {
  test.setTimeout(120_000);
  const { seen, landings } = await page.evaluate(async (module) => {
    const fixture = (await import(module)) as TownMapFixture;
    return { seen: fixture.noticesBuildings(), landings: fixture.landEverywhere(6) };
  }, TOWN_MAP_MODULE);
  // The warehouse and the car park's building are noticed; the street and the gas canopy aren't.
  expect(seen).toEqual([true, true, false, false]);
  expect(landings.tried).toBeGreaterThan(2000);
  expect(landings.onBuildings).toBeGreaterThan(200);
  expect(landings.inside).toEqual([]);
  expect(landings.moved).toEqual([]);
});

test('every shot in town has a mark that opens it exactly', async ({ page }) => {
  test.setTimeout(150_000);
  await openMap(page);
  await expect(map(page).locator('.mark')).toHaveCount(IN_TOWN.length);
  await page.keyboard.press('m');
  for (const shot of IN_TOWN) {
    await openMap(page);
    // A real click, so a mark hidden under another would fail here.
    await mark(page, shot.id).click();
    await expect(map(page)).toBeHidden();
    const { p, yaw, pitch, fov } = await cameraOf(page);
    expect({ p, yaw, pitch, fov }, shot.name).toEqual({ p: shot.p, yaw: shot.yaw, pitch: shot.pitch, fov: shot.fov });
  }
  // As if its thumbnail was clicked: its area is showing, and it's the open one.
  const last = IN_TOWN.at(-1);
  await expect(page.locator('#shotArea')).toHaveValue(last?.area ?? '');
  await expect(page.locator('#shotGrid .tile.chosen')).toHaveAttribute('data-shot', last?.id ?? '');
});

test("the owner's own views are marked, and hidden shots aren't", async ({ page }) => {
  await page.getByRole('button', { name: 'Delete Diner booth' }).click();
  await page.evaluate(() => window.__town?.fly.setView({ p: [100, 1.6, 1], yaw: 1, pitch: 0.1, fov: 50 }));
  await page.getByRole('button', { name: 'Save this view' }).click();
  await expect(page.locator('#shotGrid [data-shot="view-1"]')).toBeVisible();
  await openMap(page);
  await expect(mark(page, 'diner-booth')).toHaveCount(0);
  await expect(mark(page, 'view-1')).toHaveClass(/mine/);
  await mark(page, 'view-1').click();
  expect(await cameraOf(page)).toEqual({ p: [100, 1.6, 1], yaw: 1, pitch: 0.1, fov: 50 });
});

test('after zooming and dragging, marks and clicks still match the town', async ({ page }) => {
  await openMap(page);
  const markAt = async (id: string) => {
    const box = await mark(page, id).boundingBox();
    if (!box) throw new Error(`${id} has no mark.`);
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };
  const id = 'suburbs-end-of-the-cul-de-sac';
  const shot = SHOTS.find((candidate) => candidate.id === id);
  const start = await markAt(id);
  await page.mouse.move(start.x, start.y);
  await page.mouse.wheel(0, -500);
  await expect(async () => {
    // The wheel has turned once another mark, 180 m away, has moved well off to the side.
    expect((await markAt('school-empty-lot-and-flagpole')).x).toBeLessThan(200);
  }).toPass();
  // Zooming keeps what's under the pointer there, to the pixel or two a mouse can be placed.
  const zoomed = await markAt(id);
  expect(Math.hypot(zoomed.x - start.x, zoomed.y - start.y)).toBeLessThan(2);

  // A drag moves the map and never counts as a click.
  await page.mouse.move(start.x - 60, start.y - 60);
  await page.mouse.down();
  await page.mouse.move(start.x - 160, start.y - 100, { steps: 4 });
  await page.mouse.up();
  await expect(map(page)).toBeVisible();
  const moved = await markAt(id);
  const box = await field(page);
  expect(moved.x - zoomed.x).toBeCloseTo(-100, 0);
  expect(moved.y - zoomed.y).toBeCloseTo(-40, 0);

  // Zoomed in e times on 1.57 px/m or so, 30 pixels are about 7 m.
  await page.mouse.click(moved.x - 30, moved.y);
  await expect(map(page)).toBeHidden();
  const { p } = await cameraOf(page);
  const scale = viewOf(TOWN_AREA, box).scale * Math.E;
  expect(p[0]).toBeCloseTo((shot?.p[0] ?? 0) - 30 / scale, 0);
  expect(p[2]).toBeCloseTo(shot?.p[2] ?? 0, 0);
});

test('looking at the map changes no setting and no pixel of the picture', async ({ page }) => {
  const state = () =>
    page.evaluate(() => {
      const town = window.__town;
      if (!town) throw new Error('The app has no test hooks.');
      town.drawAt(0.3);
      const { pixels } = town.renderer.read();
      return { params: { ...town.params }, view: town.fly.getView(), pixels: Array.from(pixels) };
    });
  // The gas station is lit, wet and beyond reach of half the town.
  await page.evaluate(() => {
    const town = window.__town;
    if (!town) return;
    Object.assign(town.params, { rain: 0.7, wet: 1, snap: 2, clutter: 1, holiday: 'christmas', mist: 0.4 });
    town.fly.setView({ p: [-146, 1.6, -5], yaw: Math.PI, pitch: 0, fov: 55 });
  });
  const before = await state();
  await openMap(page);
  await map(page).getByRole('button', { name: 'Zoom in' }).click();
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await expect(map(page)).toBeHidden();
  const after = await state();
  expect(after.params).toEqual(before.params);
  expect(after.view).toEqual(before.view);
  expect(after.pixels.filter((value, i) => value !== before.pixels[i])).toHaveLength(0);
});

test('during an export it stays shut, and says why', async ({ page }) => {
  await page.getByRole('button', { name: 'Export loop' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeVisible();
  await page.keyboard.press('m');
  await expect(page.locator('.toast')).toHaveText('The map opens once the export has finished.');
  await expect(map(page)).toBeHidden();
  await page.getByRole('button', { name: 'Cancel' }).click();
});
