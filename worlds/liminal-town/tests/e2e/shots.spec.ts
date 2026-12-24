import { expect, test, type Page } from '@playwright/test';
import type { CameraView } from '../../src/engine/camera';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';

const BUILTINS = builtinShots as Shot[];

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

/** The camera as the app sees it, and as three.js has it. */
function cameraOf(page: Page): Promise<CameraView & { threeFov: number; rotation: number[] }> {
  return page.evaluate(() => {
    const fly = window.__town?.fly;
    if (!fly) throw new Error('The app has no camera.');
    const { rotation } = fly.camera;
    // Converting the order adds rounding, so only the scene's own starting angles need it.
    const { x, y, z } = rotation.order === 'YXZ' ? rotation : rotation.clone().reorder('YXZ');
    return { ...fly.getView(), threeFov: fly.camera.fov, rotation: [x, y, z] };
  });
}

const shotChip = (page: Page, id: string) => page.locator(`[data-shot="${id}"]`);

/** Shows the shot's area in the grid, then opens it. */
async function openShot(page: Page, shot: Shot): Promise<void> {
  await page.getByLabel('Area', { exact: true }).selectOption(shot.area);
  await shotChip(page, shot.id).locator('.go').click();
}

test('the camera starts on the first built-in shot, as the prototype did', async ({ page }) => {
  const [first] = BUILTINS;
  const view = await cameraOf(page);
  expect(view).toMatchObject({
    p: first?.p,
    yaw: first?.yaw,
    pitch: first?.pitch,
    fov: first?.fov,
    rotation: [first?.pitch, first?.yaw, 0],
  });
});

test('every built-in shot is listed under its area, in the order of the presets file', async ({ page }) => {
  const areas = new Set(BUILTINS.map((shot) => shot.area));
  await expect(page.locator('#shotArea option')).toHaveText(['Downtown', 'Gas station', 'Motel', 'Apartments', 'Park', 'Suburbs', 'School', 'Forest', 'Lakeside', 'Model check', 'Prop gallery', 'Water check']);
  for (const [area, heading] of [['downtown', 'Downtown'], ['motel', 'Motel'], ['model-check', 'Model check'], ['prop-gallery', 'Prop gallery']] as const) {
    await page.getByLabel('Area', { exact: true }).selectOption(area);
    const group = page.getByRole('group', { name: heading });
    await expect(group.locator('.go')).toHaveText(BUILTINS.filter((shot) => shot.area === area).map((shot) => shot.name));
  }
  expect(areas).toEqual(new Set(['downtown', 'gas-station', 'motel', 'apartments', 'park', 'suburbs', 'school', 'forest', 'lakeside', 'model-check', 'prop-gallery', 'water-check']));
});

test('clicking a shot sets the camera position, yaw, pitch and fov exactly', async ({ page }) => {
  for (const shot of BUILTINS) {
    await openShot(page, shot);
    const view = await cameraOf(page);
    expect(view, shot.name).toMatchObject({
      p: shot.p,
      yaw: shot.yaw,
      pitch: shot.pitch,
      fov: shot.fov,
      threeFov: shot.fov,
      rotation: [shot.pitch, shot.yaw, 0],
    });
  }
});

test.describe('flying', () => {
  test.beforeEach(async ({ page }) => {
    // Facing north, level, so every move is easy to predict.
    await page.evaluate(() => window.__town?.fly.setView({ p: [0, 2, 0], yaw: 0, pitch: 0, fov: 55 }));
  });

  /**
   * Holds `keys`, then moves the camera by exactly `seconds` while they're held. The test
   * browser draws only a few frames a second, so timing a real key hold wouldn't be exact.
   */
  async function hold(page: Page, keys: string[], seconds: number): Promise<number[]> {
    for (const key of keys) await page.keyboard.down(key);
    const moved = await page.evaluate((time) => {
      const fly = window.__town?.fly;
      if (!fly) throw new Error('The app has no camera.');
      const before = fly.getView();
      fly.step(time);
      const after = fly.getView();
      // Measured here, around the exact step, because a frame can also move it in between.
      return [
        ...[0, 1, 2].map((i) => (after.p[i] ?? 0) - (before.p[i] ?? 0)),
        after.yaw - before.yaw,
        after.pitch - before.pitch,
      ];
    }, seconds);
    for (const key of keys.reverse()) await page.keyboard.up(key);
    return moved;
  }

  test('WASD and Q/E move at walking speed, and Shift runs', async ({ page }) => {
    const close = (moved: number[], expected: number[]): void =>
      moved.slice(0, 3).forEach((value, i) => expect(value).toBeCloseTo(expected[i] ?? 0, 9));
    close(await hold(page, ['KeyW'], 1), [0, 0, -2.6]);
    close(await hold(page, ['KeyS'], 1), [0, 0, 2.6]);
    close(await hold(page, ['KeyD'], 1), [2.6, 0, 0]);
    close(await hold(page, ['KeyA'], 0.5), [-1.3, 0, 0]);
    close(await hold(page, ['KeyE'], 1), [0, 2.6, 0]);
    close(await hold(page, ['KeyQ'], 1), [0, -2.6, 0]);
    close(await hold(page, ['Shift', 'KeyW'], 1), [0, 0, -9]);
    // Nothing held, nothing moves.
    close(await hold(page, [], 1), [0, 0, 0]);
  });

  test('letting go of the window releases every key', async ({ page }) => {
    await page.keyboard.down('KeyW');
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    const moved = await page.evaluate(() => window.__town?.fly.step(1));
    await page.keyboard.up('KeyW');
    expect(moved).toBe(false);
  });

  test('dragging turns the camera by the same amount as in the prototype', async ({ page }) => {
    const box = await page.locator('#view').boundingBox();
    if (!box) throw new Error('No view.');
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 100, y + 50, { steps: 5 });
    await page.mouse.up();

    const view = await cameraOf(page);
    expect(view.yaw).toBeCloseTo(-0.35, 6);
    expect(view.pitch).toBeCloseTo(-0.175, 6);
    expect(view.p).toEqual([0, 2, 0]);
  });

  test('the wheel moves the camera along its view', async ({ page }) => {
    const box = await page.locator('#view').boundingBox();
    if (!box) throw new Error('No view.');
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -250);
    await expect.poll(async () => (await cameraOf(page)).p[2]).toBeCloseTo(-1, 6);
  });

  test('the arrow keys turn, and pitch stops short of straight up', async ({ page }) => {
    const [, , , yaw, pitch] = await hold(page, ['ArrowLeft', 'ArrowUp'], 1);
    expect(yaw).toBeCloseTo(1.2, 9);
    expect(pitch).toBeCloseTo(0.9, 9);

    await hold(page, ['ArrowUp'], 5);
    expect((await cameraOf(page)).pitch).toBe(1.5);
  });

  test('keys typed into a text field never move the camera', async ({ page }) => {
    await page.getByRole('button', { name: 'Save this view' }).click();
    await page.getByRole('button', { name: 'Rename View 1' }).click();
    const field = page.getByRole('textbox', { name: 'New name for View 1' });
    await field.pressSequentially('wasdqe', { delay: 60 });
    await field.press('ArrowLeft');
    expect((await cameraOf(page)).p).toEqual([0, 2, 0]);
    expect((await cameraOf(page)).yaw).toBe(0);
  });
});

test('a saved view is listed, survives a reload, and brings the camera back exactly', async ({
  page,
}) => {
  const where: CameraView = { p: [3.25, 1.4, -2.125], yaw: 0.8125, pitch: -0.0625, fov: 55 };
  await page.evaluate(([view]) => window.__town?.fly.setView(view), [where] as const);
  await page.getByRole('button', { name: 'Save this view' }).click();
  await expect(page.locator('#shotsNote')).toHaveText('Saved "View 1". ✎ renames it.');
  await expect(shotChip(page, 'view-1')).toContainText('View 1');

  await openApp(page);
  const downtown = page.getByRole('group', { name: 'Downtown' });
  await expect(downtown.locator('.go').last()).toHaveText('View 1');

  await downtown.getByRole('button', { name: 'View 1', exact: true }).click();
  expect(await cameraOf(page)).toMatchObject({ ...where });
});

test('a saved view can be renamed, and Escape cancels a rename', async ({ page }) => {
  await page.getByRole('button', { name: 'Save this view' }).click();

  await page.getByRole('button', { name: 'Rename View 1' }).click();
  const field = page.getByRole('textbox', { name: 'New name for View 1' });
  await field.fill('Booth at 3 am');
  await field.press('Enter');
  await expect(shotChip(page, 'view-1').locator('.go')).toHaveText('Booth at 3 am');

  await page.getByRole('button', { name: 'Rename Booth at 3 am' }).click();
  await page.getByRole('textbox', { name: 'New name for Booth at 3 am' }).fill('Not this');
  await page.getByRole('textbox', { name: 'New name for Booth at 3 am' }).press('Escape');
  await expect(shotChip(page, 'view-1').locator('.go')).toHaveText('Booth at 3 am');

  await openApp(page);
  await expect(shotChip(page, 'view-1').locator('.go')).toHaveText('Booth at 3 am');
});

test('deleting a saved view removes it for good', async ({ page }) => {
  await page.getByRole('button', { name: 'Save this view' }).click();
  await page.getByRole('button', { name: 'Save this view' }).click();
  await page.getByRole('button', { name: 'View 1', exact: true }).click();
  await page.getByRole('button', { name: 'Delete View 1' }).click();
  await expect(shotChip(page, 'view-1')).toHaveCount(0);
  await expect(shotChip(page, 'view-2')).toHaveCount(1);

  await openApp(page);
  await expect(shotChip(page, 'view-1')).toHaveCount(0);
  // The next save reuses the free number.
  await page.getByRole('button', { name: 'Save this view' }).click();
  await expect(shotChip(page, 'view-1')).toContainText('View 1');
});

test('deleting a built-in hides it but keeps the record, and Show hidden brings it back', async ({
  page,
}) => {
  const [first] = BUILTINS;
  if (!first) throw new Error('No built-in shots.');
  await page.getByRole('button', { name: `Delete ${first.name}` }).click();
  await expect(shotChip(page, first.id)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Show 1 hidden' })).toBeVisible();

  await openApp(page);
  await expect(shotChip(page, first.id)).toHaveCount(0);
  const kept = await page.evaluate(async (id) => {
    const io = (await import('/src/engine/io.ts' as string)) as typeof import('../../src/engine/io');
    return { hidden: await io.getHiddenShots(), record: io.BUILTIN_SHOTS.find((s) => s.id === id) };
  }, first.id);
  expect(kept).toEqual({ hidden: [first.id], record: first });

  await page.getByRole('button', { name: 'Show 1 hidden' }).click();
  await expect(shotChip(page, first.id)).toHaveCount(1);
  await expect(page.getByRole('button', { name: /hidden/ })).toBeHidden();
});
