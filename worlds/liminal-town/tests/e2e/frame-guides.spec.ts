import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { GUIDE_SHAPES } from '../../src/ui/frame-guides';
import { readPng } from '../files';
import { openApp, watchForProblems } from './helpers';

/** PLAN step 6.1b: the guide sits over the picture, never in it. */
let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

/** The guide is the chosen shape, as tall as the picture, and centred on it. */
async function expectGuide(page: Page, ratio: number): Promise<void> {
  await expect(async () => {
    const guide = await page.locator('.guide').boundingBox();
    const picture = await page.locator('#screen').boundingBox();
    if (!guide || !picture) throw new Error('The guide or the picture is not showing.');
    expect(Math.abs(guide.height - picture.height)).toBeLessThanOrEqual(1);
    expect(Math.abs(guide.width - picture.height * ratio)).toBeLessThanOrEqual(1);
    expect(Math.abs(guide.x + guide.width / 2 - (picture.x + picture.width / 2))).toBeLessThanOrEqual(1);
    expect(Math.abs(guide.y - picture.y)).toBeLessThanOrEqual(1);
  }).toPass();
}

test('each shape shows over the picture, through window and resolution changes', async ({ page }) => {
  test.slow(); // the software renderer is slow at the largest size
  const guide = page.locator('.guide');
  const menu = page.getByLabel('Frame guide');
  await expect(guide).toBeHidden();
  for (const [shape, ratio] of Object.entries(GUIDE_SHAPES)) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await menu.selectOption(shape);
    await expectGuide(page, ratio);
    await page.setViewportSize({ width: 900, height: 700 });
    await expectGuide(page, ratio);
    for (const res of [216, 540]) {
      await page.evaluate((res) => {
        const town = window.__town;
        if (!town) throw new Error('The app has no test hooks.');
        town.params.res = res;
        town.sync();
      }, res);
      await expectGuide(page, ratio);
    }
  }
  await menu.selectOption('off');
  await expect(guide).toBeHidden();
});

test('it stays through a shot and a mood change, and H hides it even straight after choosing', async ({ page }) => {
  const menu = page.getByLabel('Frame guide');
  // As the owner does it: with the mouse, so the menu gives the keyboard back.
  await menu.click();
  await menu.selectOption('9:16');
  await page.getByRole('button', { name: 'Down the road', exact: true }).click();
  await page.locator('#p-mood').selectOption('cold-snow');
  await expect(menu).toHaveValue('9:16');
  await expectGuide(page, GUIDE_SHAPES['9:16']);

  await menu.click();
  await menu.selectOption('1:1');
  await page.keyboard.press('h');
  await expect(page.locator('.guide')).toBeHidden();
  await page.keyboard.press('h');
  await expectGuide(page, 1);
});

test('a saved still is the same with the guide on and off', async ({ page }) => {
  await page.getByRole('button', { name: 'Play or pause' }).click();
  const still = async () => {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Save still' }).click(),
    ]);
    return readPng(new Uint8Array(await readFile(await download.path())));
  };
  const without = await still();
  await page.getByLabel('Frame guide').selectOption('9:16');
  await expect(page.locator('.guide')).toBeVisible();
  expect(await still()).toEqual(without);
});
