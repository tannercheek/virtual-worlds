import { test } from '@playwright/test';
import { SITE_URL } from './site-server';

test('app window', async ({ page }) => {
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: 'tests/artifacts/app.png' });
});

test('app window on the Virtual Worlds site, with the link back to the map', async ({ page }) => {
  await page.goto(`${SITE_URL}/worlds/liminal-town/`);
  await page.waitForLoadState('networkidle');
  await page.evaluate(() => document.fonts.ready);
  // The link fades out when the mouse is still, so move it first.
  await page.mouse.move(400, 300);
  await page.screenshot({ path: 'tests/artifacts/app-on-site.png' });
});
