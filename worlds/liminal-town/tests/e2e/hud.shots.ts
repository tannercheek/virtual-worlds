import { test } from '@playwright/test';

test('the F-key performance readout over the "Down the road" shot', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => window.__town !== undefined);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: 'Down the road', exact: true }).click();
  await page.keyboard.press('f');
  await page.mouse.move(0, 0);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: 'tests/artifacts/hud.png' });
});
