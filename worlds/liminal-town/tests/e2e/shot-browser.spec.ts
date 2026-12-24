import { expect, test, type Page } from '@playwright/test';
import type { Shot } from '../../src/engine/io';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openApp, watchForProblems } from './helpers';
import { waitForThumbnails } from './thumbnails';

/* The shot browser (step 5.1): areas, thumbnails, rename, reorder and default moods. */

const BUILTINS = builtinShots as Shot[];
const DOWNTOWN = BUILTINS.filter((shot) => shot.area === 'downtown').map((shot) => shot.name);

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

const area = (page: Page) => page.getByLabel('Area', { exact: true });
const tile = (page: Page, id: string) => page.locator(`#shotGrid [data-shot="${id}"]`);
const names = (page: Page) => page.locator('#shotGrid .go');
const keyOf = (page: Page, id: string) => tile(page, id).locator('img').getAttribute('data-key');

/** How much the thumbnail's pixels vary, and their bytes, read back from the image itself. */
function picture(page: Page, id: string): Promise<{ width: number; height: number; spread: number; pixels: number[] }> {
  return tile(page, id)
    .locator('img')
    .evaluate((image: HTMLImageElement) => {
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No 2D canvas.');
      context.drawImage(image, 0, 0);
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let sum = 0;
      let sumSquares = 0;
      const count = data.length / 4;
      for (let i = 0; i < data.length; i += 4) {
        const grey = ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)) / 3;
        sum += grey;
        sumSquares += grey * grey;
      }
      const mean = sum / count;
      return {
        width: canvas.width,
        height: canvas.height,
        spread: Math.sqrt(sumSquares / count - mean * mean),
        pixels: Array.from(data),
      };
    });
}

/** What the browser keeps for each shot: the key it was drawn from. */
function storedKeys(page: Page, ids: string[]): Promise<(string | undefined)[]> {
  return page.evaluate(async (wanted) => {
    const module = '/src/engine/thumbnail-store.ts';
    const store = (await import(module)) as typeof import('../../src/engine/thumbnail-store');
    return Promise.all(wanted.map(async (id) => (await store.getThumbnail(id))?.key));
  }, ids);
}

test('every built-in shot has a thumbnail, kept in the browser', async ({ page }) => {
  test.setTimeout(240_000);
  const keys = new Map<string, string | null>();
  for (const name of new Set(BUILTINS.map((shot) => shot.area))) {
    await area(page).selectOption(name);
    await waitForThumbnails(page);
    for (const shot of BUILTINS.filter((candidate) => candidate.area === name)) {
      const drawn = await picture(page, shot.id);
      // Half the smallest render size, and a picture rather than a flat colour.
      expect({ id: shot.id, width: drawn.width, height: drawn.height }).toEqual({ id: shot.id, width: 192, height: 108 });
      expect(drawn.spread, shot.id).toBeGreaterThan(2);
      keys.set(shot.id, await keyOf(page, shot.id));
    }
  }
  const ids = BUILTINS.map((shot) => shot.id);
  expect(await storedKeys(page, ids)).toEqual(ids.map((id) => keys.get(id)));

  // After a reload they come straight back, with the same keys.
  await openApp(page);
  await waitForThumbnails(page);
  expect(await keyOf(page, 'diner-booth')).toBe(keys.get('diner-booth'));
});

test('a thumbnail is drawn again when its shot changes, and only then', async ({ page }) => {
  await waitForThumbnails(page);
  const before = await keyOf(page, 'under-the-lamp');
  const pixels = (await picture(page, 'under-the-lamp')).pixels;

  // A new name or place doesn't change the picture.
  await page.getByRole('button', { name: 'Under the lamp', exact: true }).click();
  await page.getByRole('button', { name: 'Rename Under the lamp' }).click();
  await page.getByRole('textbox', { name: 'New name for Under the lamp' }).fill('The lamp');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Move The lamp earlier' }).click();
  await waitForThumbnails(page);
  expect(await keyOf(page, 'under-the-lamp')).toBe(before);

  // A new default mood does, and the new picture shows it.
  await page.getByLabel('Default mood for The lamp').selectOption('snow-night');
  await waitForThumbnails(page);
  expect(await keyOf(page, 'under-the-lamp')).not.toBe(before);
  expect((await picture(page, 'under-the-lamp')).pixels).not.toEqual(pixels);
  expect(await storedKeys(page, ['under-the-lamp'])).toEqual([await keyOf(page, 'under-the-lamp')]);

  // Back to no mood, it's the first picture again.
  await page.getByLabel('Default mood for The lamp').selectOption('');
  await waitForThumbnails(page);
  expect(await keyOf(page, 'under-the-lamp')).toBe(before);
  expect((await picture(page, 'under-the-lamp')).pixels).toEqual(pixels);
});

test("a saved view gets a thumbnail, and deleting the view forgets it", async ({ page }) => {
  await page.evaluate(() => window.__town?.fly.setView({ p: [6, 1.6, 4], yaw: 2.2, pitch: 0, fov: 55 }));
  await page.getByRole('button', { name: 'Save this view' }).click();
  await waitForThumbnails(page);
  expect((await picture(page, 'view-1')).spread).toBeGreaterThan(2);
  expect(await storedKeys(page, ['view-1'])).toEqual([await keyOf(page, 'view-1')]);

  await page.getByRole('button', { name: 'Delete View 1' }).click();
  await expect(tile(page, 'view-1')).toHaveCount(0);
  await expect.poll(() => storedKeys(page, ['view-1'])).toEqual([undefined]);
});

test('a shot with a default mood opens in it; one without keeps the mood as it is', async ({ page }) => {
  const mood = () => page.evaluate(() => ({ mood: window.__town?.params.mood, rain: window.__town?.params.rain }));
  await page.getByRole('button', { name: 'Across the street', exact: true }).click();
  await page.getByLabel('Default mood for Across the street').selectOption('rain-late');
  await expect(page.locator('#shotsNote')).toHaveText('"Across the street" now opens in Rain, late.');
  // Chosen for the shot on screen, so it shows straight away.
  expect(await mood()).toMatchObject({ mood: 'rain-late' });
  const rainy = await mood();

  await page.locator('#p-mood').selectOption('sodium-night');
  await page.getByRole('button', { name: 'Diner booth', exact: true }).click();
  expect(await mood()).toMatchObject({ mood: 'sodium-night' });

  await page.getByRole('button', { name: 'Across the street', exact: true }).click();
  expect(await mood()).toEqual(rainy);
  await expect(page.locator('#p-mood')).toHaveValue('rain-late');

  // Kept in the browser.
  await openApp(page);
  await page.getByRole('button', { name: 'Across the street', exact: true }).click();
  await expect(page.getByLabel('Default mood for Across the street')).toHaveValue('rain-late');
  expect(await mood()).toEqual(rainy);
});

test('a saved view keeps the mood it was saved in', async ({ page }) => {
  await page.locator('#p-mood').selectOption('white-fog');
  await page.getByRole('button', { name: 'Save this view' }).click();
  await expect(page.getByLabel('Default mood for View 1')).toHaveValue('white-fog');
  const saved = await page.evaluate(async () => {
    const module = '/src/engine/io.ts';
    const io = (await import(module)) as typeof import('../../src/engine/io');
    return io.getShots();
  });
  expect(saved[0]?.mood).toBe('white-fog');
});

test('a built-in can be renamed, and Reset puts its name and mood back', async ({ page }) => {
  await page.getByRole('button', { name: 'Rename Diner booth' }).click();
  await page.getByRole('textbox', { name: 'New name for Diner booth' }).fill('Booth, 3 am');
  await page.keyboard.press('Enter');
  await page.getByLabel('Default mood for Booth, 3 am').selectOption('warm-window');
  await expect(tile(page, 'diner-booth').locator('.go')).toHaveText('Booth, 3 am');

  await openApp(page);
  await expect(tile(page, 'diner-booth').locator('.go')).toHaveText('Booth, 3 am');
  // The record shipped with the app is untouched: only the change is kept.
  const kept = await page.evaluate(async () => {
    const module = '/src/engine/io.ts';
    const io = (await import(module)) as typeof import('../../src/engine/io');
    return { edits: await io.getShotEdits(), shipped: io.BUILTIN_SHOTS[0] };
  });
  expect(kept.edits).toEqual({ 'diner-booth': { name: 'Booth, 3 am', mood: 'warm-window' } });
  expect(kept.shipped).toEqual(BUILTINS[0]);

  await page.getByRole('button', { name: 'Reset Booth, 3 am' }).click();
  await expect(tile(page, 'diner-booth').locator('.go')).toHaveText('Diner booth');
  await expect(page.getByLabel('Default mood for Diner booth')).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Reset Diner booth' })).toHaveCount(0);
});

test('shots can be moved by their arrows or by dragging, and Reset puts a built-in back', async ({ page }) => {
  await expect(names(page)).toHaveText(DOWNTOWN);
  await expect(page.getByRole('button', { name: 'Move Diner booth earlier' })).toBeDisabled();

  await page.getByRole('button', { name: 'Move Diner booth later' }).click();
  await expect(names(page)).toHaveText([DOWNTOWN[1], DOWNTOWN[0], ...DOWNTOWN.slice(2)] as string[]);

  // Dragging "Parking lot" onto the first thumbnail puts it first.
  await tile(page, 'parking-lot').dragTo(tile(page, 'across-the-street'));
  const moved = ['Parking lot', 'Across the street', 'Diner booth', ...DOWNTOWN.slice(2).filter((name) => name !== 'Parking lot')];
  await expect(names(page)).toHaveText(moved);

  // The order is kept in the browser.
  await openApp(page);
  await expect(names(page)).toHaveText(moved);

  // A saved view can go anywhere too. It's listed last, so the window is made tall enough to
  // show both ends of the grid: a test's drag can't scroll the rail as a real one does.
  await page.setViewportSize({ width: 1440, height: 1600 });
  await page.getByRole('button', { name: 'Save this view' }).click();
  await tile(page, 'view-1').dragTo(tile(page, 'parking-lot'));
  await expect(names(page).first()).toHaveText('View 1');

  // Reset puts the diner booth back first among the built-ins, and leaves the rest alone.
  await page.getByRole('button', { name: 'Diner booth', exact: true }).click();
  await page.getByRole('button', { name: 'Reset Diner booth' }).click();
  await expect(names(page)).toHaveText(['View 1', 'Diner booth', 'Parking lot', 'Across the street', ...moved.slice(3)]);
});

test('each area lists its own shots, and a saved view goes into the area shown', async ({ page }) => {
  await area(page).selectOption('park');
  await expect(names(page)).toHaveText(BUILTINS.filter((shot) => shot.area === 'park').map((shot) => shot.name));
  await expect(page.getByRole('group', { name: 'Park' })).toBeVisible();
  // The open shot is downtown, so there's nothing to edit here yet.
  await expect(page.locator('#shotEditor')).toBeHidden();

  await page.getByRole('button', { name: 'Save this view' }).click();
  await expect(tile(page, 'view-1')).toHaveCount(1);
  await area(page).selectOption('downtown');
  await expect(tile(page, 'view-1')).toHaveCount(0);
});

test('thumbnails draw in a browser that ran an older version of the app', async ({ page }) => {
  // Earlier versions kept the save folder in a database called `liminal-town`, with a store
  // of their own. Browsers that ran them still have it, and it must not stop the thumbnails.
  await page.evaluate(
    () =>
      new Promise<void>((done, fail) => {
        const asked = indexedDB.open('liminal-town', 1);
        asked.onupgradeneeded = () => asked.result.createObjectStore('save-folder');
        asked.onsuccess = () => {
          asked.result.close();
          done();
        };
        asked.onerror = () => fail(asked.error);
      }),
  );
  await openApp(page);
  await waitForThumbnails(page);
  expect((await picture(page, 'diner-booth')).spread).toBeGreaterThan(2);
  expect(await storedKeys(page, ['diner-booth'])).toEqual([await keyOf(page, 'diner-booth')]);
  // The old database is left as it was.
  const oldStores = await page.evaluate(
    () =>
      new Promise<string[]>((done) => {
        const asked = indexedDB.open('liminal-town');
        asked.onsuccess = () => {
          done([...asked.result.objectStoreNames]);
          asked.result.close();
        };
      }),
  );
  expect(oldStores).toEqual(['save-folder']);
});

test('thumbnails still draw when the browser refuses to store them', async ({ page }) => {
  await page.addInitScript(() => {
    indexedDB.open = () => {
      throw new DOMException('Storage is turned off.', 'SecurityError');
    };
  });
  await openApp(page);
  await waitForThumbnails(page);
  expect((await picture(page, 'diner-booth')).spread).toBeGreaterThan(2);
});
