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

test('shots: a saved and renamed view, and a built-in shot picked', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__town !== undefined);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: 'Save this view' }).click();
  await page.getByRole('button', { name: 'Rename View 1' }).click();
  await page.getByRole('textbox', { name: 'New name for View 1' }).fill('Brick corner');
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Parking lot', exact: true }).click();
  await page.getByRole('button', { name: 'Delete Parking lot' }).click();
  await page.getByRole('button', { name: 'Across the street', exact: true }).click();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: 'tests/artifacts/shots.png' });
});

test('panel: every section open, and the name box for a new mood', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__town !== undefined);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: 'Play or pause' }).click();
  await page.evaluate(() => {
    for (const section of document.querySelectorAll('details')) section.open = true;
  });
  await page.locator('#p-lampColor').scrollIntoViewIfNeeded();
  await page.mouse.move(0, 0);
  await page.screenshot({ path: 'tests/artifacts/panel.png' });
  await page.getByRole('button', { name: 'Save as mood…' }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Late shift');
  await page.screenshot({ path: 'tests/artifacts/save-mood.png' });
});
