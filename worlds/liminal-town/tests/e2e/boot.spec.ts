import { expect, test } from '@playwright/test';

test('the app loads with no errors and no outside requests', async ({ page, baseURL }) => {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`page: ${error.message}`));
  page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
  page.on('request', (request) => {
    const url = request.url();
    if (url.startsWith('http') && !url.startsWith(`${baseURL}/`)) {
      problems.push(`outside request: ${url}`);
    }
  });

  await page.goto('/');
  await page.waitForLoadState('networkidle');

  await expect(page).toHaveTitle('Liminal Town');
  await expect(page.getByRole('heading', { name: 'Liminal Town' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('the viewport fills the space left of the 330 px rail, above the transport bar', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('#rail')).toHaveCSS('width', '330px');

  const bar = await page.locator('.bar').boundingBox();
  const view = await page.locator('#view').boundingBox();
  expect(bar).not.toBeNull();
  expect(view).toEqual({ x: 0, y: 0, width: 1440 - 330, height: 900 - (bar?.height ?? 0) });
  expect(bar).toMatchObject({ x: 0, y: view?.height, width: 1440 - 330 });
});

test('the bundled Archivo font is used', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#rail h1')).toHaveCSS('font-family', /^Archivo/);
  // fonts.check() is true for unknown fonts, so look for a face that really loaded.
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.fonts].some(
          (face) => face.family.replace(/["']/g, '') === 'Archivo' && face.status === 'loaded',
        ),
      ),
    )
    .toBe(true);
});

test('the test browser can draw WebGL', async ({ page }) => {
  await page.goto('/');
  const hasWebGL = await page.evaluate(
    () => document.createElement('canvas').getContext('webgl2') !== null,
  );
  expect(hasWebGL).toBe(true);
});
