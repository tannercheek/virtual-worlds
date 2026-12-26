import { readdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { watchForProblems } from './helpers';
import { SITE_DIR, SITE_URL } from './site-server';

/*
 * The whole Virtual Worlds site, built by scripts/build-site.mjs as the publish workflow
 * builds it, and served from a plain file server, as GitHub Pages serves it (SPEC §4.1).
 */

test('the built world loads inside the site with no errors and draws its picture', async ({
  page,
}) => {
  const problems = watchForProblems(page);
  page.on('requestfailed', (request) => problems.push(`failed: ${request.url()}`));
  page.on('response', (response) => {
    if (response.status() >= 400) problems.push(`${response.status()}: ${response.url()}`);
  });
  page.on('request', (request) => {
    if (!request.url().startsWith(`${SITE_URL}/`) && request.url().startsWith('http')) {
      problems.push(`outside request: ${request.url()}`);
    }
  });

  await page.goto(`${SITE_URL}/worlds/liminal-town/`);
  await page.waitForLoadState('networkidle');

  await expect(page).toHaveTitle('Liminal Town');
  await expect(page.locator('#rail h1')).toHaveText('Liminal Town');
  await expect(page.getByRole('region', { name: 'Saving' })).toContainText('To Downloads');
  // The canvas takes the render size once the first frame is drawn.
  await expect(page.locator('#screen')).toHaveAttribute('width', '480');
  expect(problems).toEqual([]);
});

test('the world has a "Worlds" link back to its island on the map', async ({ page }) => {
  await page.goto(`${SITE_URL}/worlds/liminal-town/`);

  const back = page.getByRole('link', { name: 'Back to the world map' });
  await expect(back).toHaveAttribute('href', `${SITE_URL}/#liminal-town`);
  // The link fades and lets clicks through after 2.5 s without the mouse moving, and the town can
  // take that long to load here. Any movement brings it back, so this clicks as a visitor does:
  // moving there, pressing and letting go in one go, without Playwright's checks in between.
  const box = await back.boundingBox();
  if (!box) throw new Error('The link has no place on the page.');
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(`${SITE_URL}/#liminal-town`);
});

test("the map finds Liminal Town's files", async ({ page, request }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto(`${SITE_URL}/`);
  await page.waitForLoadState('networkidle');

  // The same check the map makes before it warns that a world's files are missing.
  const index = await request.head(`${SITE_URL}/worlds/liminal-town/index.html`);
  expect(index.status()).toBe(200);
  expect(errors).toEqual([]);
});

test("the world's source code isn't published, only the built app", async () => {
  const world = path.join(SITE_DIR, 'worlds/liminal-town');
  const published = await readdir(world);
  expect(published).toEqual(expect.arrayContaining(['index.html', 'assets']));
  for (const source of ['src', 'package.json', 'CLAUDE.md', 'reference', 'node_modules', 'tests']) {
    expect(published, source).not.toContain(source);
  }
});
