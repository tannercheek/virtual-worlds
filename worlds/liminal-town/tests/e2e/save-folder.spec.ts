import { expect, test, type Page } from '@playwright/test';
import type { Mood, Shot, Snapshot } from '../../src/engine/io';
import { openApp } from './helpers';

/*
 * A headless browser can't use the folder picker, so these tests hand the app a folder in
 * the browser's private storage instead (the Origin Private File System). It's a real
 * folder handle, so the app saves into it exactly as it would into a folder on disk. Every
 * test gets a fresh browser profile, so each one starts with nothing saved anywhere.
 */

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const IO_MODULE = '/src/engine/io.ts';
type Io = typeof import('../../src/engine/io');

const FOLDER = 'Test saves';

const SNAPSHOT: Snapshot = {
  app: 'liminal-town',
  version: 1,
  settings: { fog: 0.045, mood: 'sodium-night' },
  camera: { p: [1, 1.7, 3], yaw: 0.5, pitch: -0.1, fov: 55 },
};

const shot = (id: string): Shot => ({
  id,
  name: `Shot ${id} – café`,
  area: 'downtown',
  p: [1, 2, 3],
  yaw: 1,
  pitch: 0,
  fov: 55,
});

const MOOD: Mood = { id: 'test-mood', name: 'Test mood', values: { fog: 0.05 } };

/** Gives the app the test folder, the way clicking Choose… gives it the owner's. */
async function useTestFolder(page: Page): Promise<void> {
  await page.evaluate(
    async ({ module, name }) => {
      const io = (await import(module)) as Io;
      const root = await navigator.storage.getDirectory();
      await io.connectSaveFolder(await root.getDirectoryHandle(name, { create: true }));
    },
    { module: IO_MODULE, name: FOLDER },
  );
}

/** Every file in the browser's private storage, with its text (or size, for a PNG). */
function listSaved(page: Page): Promise<Record<string, string>> {
  return page.evaluate(async () => {
    const files: Record<string, string> = {};
    async function walk(folder: FileSystemDirectoryHandle, prefix: string): Promise<void> {
      for await (const [name, handle] of folder) {
        if (handle.kind === 'directory') {
          await walk(handle, `${prefix}${name}/`);
        } else {
          const file = await handle.getFile();
          files[prefix + name] = name.endsWith('.png') ? 'a PNG' : await file.text();
        }
      }
    }
    await walk(await navigator.storage.getDirectory(), '');
    return files;
  });
}

/** Runs `action` with the app's save functions, in the page. */
function withIo<T, A>(page: Page, arg: A, action: (io: Io, arg: A) => Promise<T>): Promise<T> {
  return page.evaluate(
    async ({ module, source, value }) => {
      const io = (await import(module)) as Io;
      // Playwright can only send plain data into the page, so the action travels as text.
      const run = new Function(`return (${source})`)() as (io: Io, arg: A) => Promise<T>;
      return run(io, value as A);
    },
    { module: IO_MODULE, source: action.toString(), value: arg },
  );
}

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test('with no folder chosen, the row says so and shots stay in the browser', async ({ page }) => {
  await expect(page.locator('#saveFolderName')).toHaveText('None chosen');
  await expect(page.locator('#saveFolderNote')).toContainText('saved into a folder you choose');
  await expect(page.locator('#allowSaveFolder')).toBeHidden();

  const shots = await withIo(page, [shot('a')], async (io, list) => {
    await io.putShots(list);
    return io.getShots();
  });

  expect(shots).toEqual([shot('a')]);
  expect(await listSaved(page)).toEqual({});
});

test("choosing a folder shows its name and adds the browser's shots to the folder's", async ({
  page,
}) => {
  // The folder already has a shot from another visit (say, on the website).
  await page.evaluate(
    async ({ name, text }) => {
      const root = await navigator.storage.getDirectory();
      const presets = await (
        await root.getDirectoryHandle(name, { create: true })
      ).getDirectoryHandle('presets', { create: true });
      const file = await (await presets.getFileHandle('shots.json', { create: true })).createWritable();
      await file.write(text);
      await file.close();
    },
    { name: FOLDER, text: json([shot('from-folder')]) },
  );
  await withIo(page, [shot('from-browser')], (io, list) => io.putShots(list));

  await useTestFolder(page);

  await expect(page.locator('#saveFolderName')).toHaveText(FOLDER);
  const merged = [shot('from-folder'), shot('from-browser')];
  expect(await withIo(page, null, (io) => io.getShots())).toEqual(merged);
  expect(await listSaved(page)).toEqual({ [`${FOLDER}/presets/shots.json`]: json(merged) });
});

test('a still is saved with its settings, and a taken name gets "-2"', async ({ page }) => {
  await useTestFolder(page);

  const result = await withIo(page, SNAPSHOT, async (io, snapshot) => {
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 270;
    canvas.getContext('2d')?.fillRect(0, 0, 480, 270);
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    if (!png) throw new Error('The test picture could not be made.');
    const first = await io.saveStill('test-still', png, snapshot);
    const second = await io.saveStill('test-still', png, snapshot);
    // A PNG stores its width and height at bytes 16 and 20.
    const root = await navigator.storage.getDirectory();
    const stills = await (await root.getDirectoryHandle('Test saves')).getDirectoryHandle('stills');
    const bytes = await (await (await stills.getFileHandle('test-still.png')).getFile()).arrayBuffer();
    const view = new DataView(bytes);
    return { first, second, size: [view.getUint32(16), view.getUint32(20)] };
  });

  expect(result.first).toEqual({ path: 'stills/test-still.png' });
  expect(result.second).toEqual({ path: 'stills/test-still-2.png' });
  expect(result.size).toEqual([480, 270]);
  expect(await listSaved(page)).toEqual({
    [`${FOLDER}/presets/shots.json`]: json([]),
    [`${FOLDER}/stills/test-still.png`]: 'a PNG',
    [`${FOLDER}/stills/test-still.json`]: json(SNAPSHOT),
    [`${FOLDER}/stills/test-still-2.png`]: 'a PNG',
    [`${FOLDER}/stills/test-still-2.json`]: json(SNAPSHOT),
  });
});

test("shots and moods survive a reload, and the folder's copy wins over the browser's", async ({
  page,
}) => {
  await useTestFolder(page);
  await withIo(page, { shots: [shot('kept')], mood: MOOD }, async (io, { shots, mood }) => {
    await io.putShots(shots);
    await io.putMood(mood);
  });

  await openApp(page);
  await expect(page.locator('#saveFolderName')).toHaveText(FOLDER);
  const afterReload = await withIo(page, null, async (io) => ({
    shots: await io.getShots(),
    moods: await io.getMoods(),
  }));
  expect(afterReload.shots).toEqual([shot('kept')]);
  expect(afterReload.moods).toContainEqual(MOOD);

  // As if the browser's data were cleared: everything comes back from the folder.
  await page.evaluate(() => localStorage.clear());
  await openApp(page);
  const fromFolder = await withIo(page, null, async (io) => ({
    shots: await io.getShots(),
    moods: await io.getMoods(),
  }));
  expect(fromFolder).toEqual(afterReload);
});

test('moods can be deleted, and bad names and built-in moods are refused', async ({ page }) => {
  await useTestFolder(page);

  const result = await withIo(page, MOOD, async (io, mood) => {
    const error = (promise: Promise<unknown>): Promise<string> =>
      promise.then(
        () => 'no error',
        (reason: Error) => reason.message,
      );
    await io.putMood(mood);
    const during = await io.getMoods();
    await io.deleteMood(mood.id);
    return {
      during,
      after: await io.getMoods(),
      deleteParent: await error(io.deleteMood('../shots')),
      moodParent: await error(io.putMood({ ...mood, id: '../escaped' })),
      stillParent: await error(io.saveStill('../escaped', new Blob(['x']), {} as never)),
      builtin: await error(io.putMood({ ...mood, builtin: true })),
      missing: await error(io.deleteMood('never-saved')),
    };
  });

  expect(result.during).toContainEqual(MOOD);
  expect(result.after).not.toContainEqual(MOOD);
  expect(result.deleteParent).toContain('Names can only use');
  expect(result.moodParent).toContain('Names can only use');
  expect(result.stillParent).toContain('Names can only use');
  expect(result.builtin).toContain("Built-in moods can't be changed");
  expect(result.missing).toBe("That mood doesn't exist.");
  // Nothing outside the folder, and nothing left of the deleted mood.
  expect(await listSaved(page)).toEqual({ [`${FOLDER}/presets/shots.json`]: json([]) });
});

test('saving a still with no folder asks for one, and cancelling saves nothing', async ({
  page,
}) => {
  const message = await withIo(page, null, async (io) => {
    // Stands in for the owner closing the folder picker without choosing.
    window.showDirectoryPicker = () => Promise.reject(new DOMException('Cancelled', 'AbortError'));
    return io.saveStill('test', new Blob(['x']), {} as never).then(
      () => 'saved',
      (reason: Error) => reason.message,
    );
  });

  expect(message).toBe('No save folder was chosen, so nothing was saved.');
  await expect(page.locator('#saveFolderName')).toHaveText('None chosen');
  expect(await listSaved(page)).toEqual({});
});

test('in a browser without the folder picker, the row says saving needs Chrome or Edge', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'showDirectoryPicker', { value: undefined });
  });
  await openApp(page);

  await expect(page.locator('#saveFolderName')).toHaveText('Not available');
  await expect(page.locator('#saveFolderNote')).toHaveText('Saving files needs Chrome or Edge.');
  await expect(page.locator('#chooseSaveFolder')).toBeDisabled();
});
