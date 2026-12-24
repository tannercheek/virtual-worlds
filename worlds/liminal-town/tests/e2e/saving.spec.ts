import { readFile } from 'node:fs/promises';
import { expect, test, type Download, type Page } from '@playwright/test';
import type { Mood, Shot, Snapshot } from '../../src/engine/io';
import { openApp } from './helpers';

/*
 * Saving is downloading (SPEC §6.12). Playwright catches each download, so these tests read
 * exactly the file that would land in Downloads. Every test gets a fresh browser profile,
 * so each one starts with nothing saved.
 */

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const IO_MODULE = '/src/engine/io.ts';
type Io = typeof import('../../src/engine/io');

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

/** Runs `start` and returns the download it causes. */
async function downloadFrom(page: Page, start: () => Promise<unknown>): Promise<Download> {
  const [download] = await Promise.all([page.waitForEvent('download'), start()]);
  return download;
}

async function bytesOf(download: Download): Promise<Buffer> {
  return readFile(await download.path());
}

test.beforeEach(async ({ page }) => {
  await openApp(page);
});

test('the rail says where saving goes and offers backup and restore', async ({ page }) => {
  const saving = page.getByRole('region', { name: 'Saving' });
  await expect(saving).toContainText('To Downloads');
  await expect(saving).toContainText('Stills and loops download to your Downloads folder.');
  await expect(saving.getByRole('button', { name: 'Back up' })).toBeEnabled();
  await expect(saving.getByRole('button', { name: 'Restore…' })).toBeEnabled();
});

test('a still downloads as one PNG that carries its settings and still opens', async ({
  page,
}) => {
  const download = await downloadFrom(page, () =>
    withIo(page, SNAPSHOT, async (io, snapshot) => {
      const canvas = document.createElement('canvas');
      canvas.width = 480;
      canvas.height = 270;
      canvas.getContext('2d')?.fillRect(0, 0, 480, 270);
      const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
      if (!png) throw new Error('The test picture could not be made.');
      return io.saveStill('test-still', png, snapshot);
    }),
  );

  expect(download.suggestedFilename()).toBe('test-still.png');
  const bytes = [...(await bytesOf(download))];
  const result = await withIo(page, bytes, async (io, data) => {
    const file = new Blob([new Uint8Array(data)], { type: 'image/png' });
    // If the added chunk were broken, the browser would refuse to decode the picture.
    const picture = await createImageBitmap(file);
    return { size: [picture.width, picture.height], settings: await io.readStillSettings(file) };
  });
  expect(result.size).toEqual([480, 270]);
  expect(result.settings).toEqual(SNAPSHOT);
});

test('shots and moods survive a reload, and moods can be deleted', async ({ page }) => {
  await withIo(page, { shots: [shot('kept')], mood: MOOD }, async (io, { shots, mood }) => {
    await io.putShots(shots);
    await io.putMood(mood);
  });

  await openApp(page);
  const afterReload = await withIo(page, null, async (io) => ({
    shots: await io.getShots(),
    moods: await io.getMoods(),
  }));
  expect(afterReload.shots).toEqual([shot('kept')]);
  expect(afterReload.moods).toContainEqual(MOOD);

  const afterDelete = await withIo(page, MOOD.id, async (io, id) => {
    await io.deleteMood(id);
    return io.getMoods();
  });
  expect(afterDelete).not.toContainEqual(MOOD);
});

test('Back up downloads every shot and mood, and Restore brings them into a fresh browser', async ({
  page,
  browser,
}) => {
  await withIo(page, { shots: [shot('a'), shot('b')], mood: MOOD }, async (io, { shots, mood }) => {
    await io.putShots(shots);
    await io.putMood(mood);
    await io.putHiddenShots(['diner-booth']);
    // Step 5.1: a renamed built-in with a default mood, and a new order.
    await io.putShotEdits({ 'under-the-lamp': { name: 'Lamp, late', mood: 'rain-late' } });
    await io.putShotOrder(['b', 'under-the-lamp', 'a']);
  });

  const backup = await downloadFrom(page, () =>
    page.getByRole('button', { name: 'Back up' }).click(),
  );
  expect(backup.suggestedFilename()).toMatch(/^liminal-town-presets_\d{4}-\d{2}-\d{2}\.json$/);
  await expect(page.locator('#presetsNote')).toHaveText(
    `Downloaded ${backup.suggestedFilename()}.`,
  );
  const backupPath = await backup.path();

  // Another browser profile, as the site and localhost are: it starts with one shot of its
  // own and an older copy of "b".
  const other = await browser.newPage();
  await openApp(other);
  await withIo(other, [shot('own'), { ...shot('b'), fov: 30 }], (io, list) => io.putShots(list));

  await other.locator('#presetsFile').setInputFiles(backupPath);
  await expect(other.locator('#presetsNote')).toHaveText('Restored 2 shots and 1 mood.');
  const restored = await withIo(other, null, async (io) => ({
    shots: await io.getShots(),
    moods: await io.getMoods(),
    hidden: await io.getHiddenShots(),
    edits: await io.getShotEdits(),
    order: await io.getShotOrder(),
  }));
  // Its own shot is kept, and the backup's "b" wins.
  expect(restored.shots).toEqual([shot('own'), shot('a'), shot('b')]);
  expect(restored.moods).toContainEqual(MOOD);
  // The built-in hidden in the first browser is hidden here too, and its list says so.
  expect(restored.hidden).toEqual(['diner-booth']);
  // The built-in's new name and mood come across, and so does the order, with the shot only
  // this browser has after the backup's.
  expect(restored.edits).toEqual({ 'under-the-lamp': { name: 'Lamp, late', mood: 'rain-late' } });
  expect(restored.order).toEqual(['b', 'under-the-lamp', 'a']);
  await expect(other.locator('[data-shot="under-the-lamp"] .go')).toHaveText('Lamp, late');
  await expect(other.locator('#shotGrid .go').first()).toHaveText(/Shot b/);
  await expect(other.locator('[data-shot="diner-booth"]')).toHaveCount(0);
  await expect(other.locator('[data-shot="a"]')).toHaveCount(1);
  await other.close();
});

test("restoring a file that isn't a backup says so and changes nothing", async ({ page }) => {
  await withIo(page, [shot('kept')], (io, list) => io.putShots(list));

  await page.locator('#presetsFile').setInputFiles({
    name: 'notes.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"hello": "world"}'),
  });
  await expect(page.locator('#presetsNote')).toHaveText("That file isn't a Liminal Town backup.");

  const sneaky = {
    app: 'liminal-town',
    kind: 'presets',
    version: 1,
    shots: [],
    moods: [{ ...MOOD, id: '../escaped' }],
  };
  const message = await withIo(page, JSON.stringify(sneaky), (io, text) =>
    io.restorePresets(new Blob([text])).then(
      () => 'no error',
      (reason: Error) => reason.message,
    ),
  );
  expect(message).toContain('Names can only use');

  // A shot that would replace a built-in is refused too.
  const takeover = { ...sneaky, moods: [], shots: [{ ...shot('diner-booth'), builtin: true }] };
  const refused = await withIo(page, JSON.stringify(takeover), (io, text) =>
    io.restorePresets(new Blob([text])).then(
      () => 'no error',
      (reason: Error) => reason.message,
    ),
  );
  expect(refused).toContain("is a built-in shot's id");
  expect(await withIo(page, null, (io) => io.getShots())).toEqual([shot('kept')]);
});

test('bad names and built-in moods are refused', async ({ page }) => {
  const result = await withIo(page, MOOD, async (io, mood) => {
    const error = (promise: Promise<unknown>): Promise<string> =>
      promise.then(
        () => 'no error',
        (reason: Error) => reason.message,
      );
    return {
      deleteParent: await error(io.deleteMood('../shots')),
      moodParent: await error(io.putMood({ ...mood, id: '../escaped' })),
      stillParent: await error(io.saveStill('../escaped', new Blob(['x']), {} as never)),
      stillSpace: await error(io.saveStill('my still', new Blob(['x']), {} as never)),
      builtin: await error(io.putMood({ ...mood, builtin: true })),
      missing: await error(io.deleteMood('never-saved')),
    };
  });

  expect(result.deleteParent).toContain('Names can only use');
  expect(result.moodParent).toContain('Names can only use');
  expect(result.stillParent).toContain('Names can only use');
  expect(result.stillSpace).toContain('Names can only use');
  expect(result.builtin).toContain("Built-in moods can't be changed");
  expect(result.missing).toBe("That mood doesn't exist.");
});
