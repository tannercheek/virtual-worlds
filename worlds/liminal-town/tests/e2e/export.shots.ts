import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

/** The transport bar at rest and halfway through a loop export, for review by eye. */
test('export buttons and progress', async ({ page }) => {
  test.setTimeout(180_000);
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
  await page.screenshot({ path: 'tests/artifacts/export-idle.png' });

  await page.evaluate(() => {
    const town = window.__town;
    if (!town) throw new Error('The app has no test hooks.');
    Object.assign(town.params, { loop: 20, fps: 30, out: 2160 });
    town.transport.loopChanged();
    town.sync();
  });
  await page.getByRole('button', { name: 'Export loop' }).click();
  // About a third of the way, so the progress line is easy to see.
  await page.waitForFunction(
    () => Number(/^Frame (\d+)/.exec(document.querySelector('#time')?.textContent ?? '')?.[1]) >= 200,
    null,
    { timeout: 120_000, polling: 'raf' },
  );
  await page.screenshot({ path: 'tests/artifacts/export-running.png' });
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('.toast')).toHaveText('Export cancelled. Nothing was downloaded.');
});
