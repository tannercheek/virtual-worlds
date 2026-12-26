import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { openApp, watchForProblems } from './helpers';

/** Only the built-ins: nothing was saved. */
const BUILTIN_MOODS = readdirSync('presets/moods').filter((name) => name.endsWith('.json')).length;

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test('a saved mood stays after a reload, applies its look, and can be deleted', async ({
  page,
}) => {
  const moodList = page.getByLabel('Mood preset');
  await page.locator('#p-fog').fill('0.1');
  await page.getByRole('button', { name: 'Save as mood…' }).click();
  // The name is asked for inside the page, not by the browser.
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('My foggy night');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog).toBeHidden();
  await expect(moodList).toHaveValue('my-foggy-night');
  await expect(page.getByRole('button', { name: 'Delete mood' })).toBeEnabled();

  await page.reload();
  await page.waitForFunction(() => window.__town !== undefined);
  await expect(moodList.locator('option', { hasText: 'My foggy night' })).toHaveCount(1);
  expect(await page.evaluate(() => window.__town?.params.fog)).toBe(0.045);
  await moodList.selectOption('my-foggy-night');
  expect(await page.evaluate(() => window.__town?.params.fog)).toBe(0.1);

  await page.getByRole('button', { name: 'Delete mood' }).click();
  await expect(moodList.locator('option', { hasText: 'My foggy night' })).toHaveCount(0);
  // The look stays: only the mood's name goes.
  expect(await page.evaluate(() => window.__town?.params.fog)).toBe(0.1);
});

test('built-in moods cannot be deleted, and Escape cancels saving', async ({ page }) => {
  await expect(page.getByLabel('Mood preset')).toHaveValue('sodium-night');
  await expect(page.getByRole('button', { name: 'Delete mood' })).toBeDisabled();
  await page.getByRole('button', { name: 'Save as mood…' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Never mind');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.getByLabel('Mood preset').locator('option')).toHaveCount(BUILTIN_MOODS);
});

test('H hides and shows the panels', async ({ page }) => {
  const rail = page.locator('#rail');
  await page.keyboard.press('h');
  await expect(page.locator('body')).toHaveClass(/hide-ui/);
  await expect(rail).toBeHidden();
  await expect(page.locator('.bar')).toBeHidden();
  // The picture takes the whole window.
  expect((await page.locator('#view').boundingBox())?.width).toBe(1440);
  await page.keyboard.press('h');
  await expect(rail).toBeVisible();
});

test('flying, Space plays and pauses, even after clicking a button, but not while typing', async ({
  page,
}) => {
  const play = page.getByRole('button', { name: 'Play or pause' });
  const time = page.locator('#time');
  await expect(play).toHaveText('Pause');
  await page.keyboard.press('Space');
  await expect(play).toHaveText('Play');
  const stopped = await time.textContent();
  await page.waitForTimeout(300);
  await expect(time).toHaveText(stopped ?? '');

  // Clicking a shot leaves focus on its button. Space still means play.
  await page.getByRole('button', { name: 'Under the lamp', exact: true }).click();
  await page.keyboard.press('Space');
  await expect(play).toHaveText('Pause');
  // The same for a section heading: Space doesn't fold it.
  const weather = page.getByRole('group', { name: 'Weather' });
  await weather.locator('summary').click();
  await expect(weather).not.toHaveAttribute('open');
  await page.keyboard.press('Space');
  await expect(play).toHaveText('Play');
  await expect(weather).not.toHaveAttribute('open');
  await page.keyboard.press('Space');

  // A button reached with Tab still presses with Space.
  await page.getByRole('button', { name: 'Save as mood…' }).focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Space');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(play).toHaveText('Pause');

  await page.getByText('Paste settings').click();
  await page.getByLabel('Settings to paste').fill('');
  await page.keyboard.press('Space');
  await page.keyboard.press('h');
  await expect(play).toHaveText('Pause');
  await expect(page.locator('body')).not.toHaveClass(/hide-ui/);
  await expect(page.getByLabel('Settings to paste')).toHaveValue(' h');
});

test('the scrubber pauses on the frame it is dragged to', async ({ page }) => {
  await page.locator('#scrub').fill('500');
  await expect(page.getByRole('button', { name: 'Play or pause' })).toHaveText('Play');
  await expect(page.locator('#time')).toHaveText('3.00 / 6.00 s');
  expect(await page.evaluate(() => window.__town?.transport.t01)).toBe(0.5);
});

test('a longer loop keeps the preview on the same second', async ({ page }) => {
  await page.locator('#scrub').fill('500');
  await page.locator('#p-loop').fill('12');
  await expect(page.locator('#time')).toHaveText('3.00 / 12.00 s');
});
