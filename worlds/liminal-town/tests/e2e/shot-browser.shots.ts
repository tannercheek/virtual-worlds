import { test, type Page } from '@playwright/test';
import { openApp } from './helpers';
import { waitForThumbnails } from './thumbnails';

/** The rail beside the picture, where the Shots section is. */
async function rail(page: Page, path: string): Promise<void> {
  await page.mouse.move(0, 0);
  await page.screenshot({ path });
  await page.locator('.rail').screenshot({ path: path.replace('.png', '-rail.png') });
}

test('shot browser: downtown, then the lakeside with a shot given a mood', async ({ page }) => {
  await openApp(page);
  await page.evaluate(() => document.fonts.ready);
  await waitForThumbnails(page);
  await rail(page, 'tests/artifacts/shot-browser-downtown.png');

  await page.getByLabel('Area', { exact: true }).selectOption('lakeside');
  await waitForThumbnails(page);
  await page.getByRole('button', { name: 'Lake and mountains', exact: true }).click();
  await page.getByLabel('Default mood for Lake and mountains').selectOption('blue-hour');
  await waitForThumbnails(page);
  await rail(page, 'tests/artifacts/shot-browser-lakeside.png');
});

test('shot browser: every area', async ({ page }) => {
  test.setTimeout(240_000);
  await openApp(page);
  await page.evaluate(() => document.fonts.ready);
  const areas = await page.locator('#shotArea option').evaluateAll((options) =>
    options.map((option) => (option as HTMLOptionElement).value),
  );
  for (const area of areas) {
    await page.getByLabel('Area', { exact: true }).selectOption(area);
    await waitForThumbnails(page);
    await page.locator('#shotGrid').screenshot({ path: `tests/artifacts/shot-browser/${area}.png` });
  }
});
