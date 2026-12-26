import { test } from '@playwright/test';
import { TOWN_AREA, toMap, viewOf } from '../../src/ui/map-view';
import { openApp } from './helpers';

/* The town map (step 7.4): the whole town, downtown close up, and where two clicks land. */

test('the town map, whole and close up', async ({ page }) => {
  test.slow();
  await openApp(page);
  await page.evaluate(() => document.fonts.ready);
  await page.keyboard.press('m');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'tests/artifacts/town-map.png' });

  const mark = page.locator('.mark[data-shot="diner-booth"]');
  const box = await mark.boundingBox();
  if (!box) throw new Error('The diner has no mark.');
  await page.mouse.move(box.x + 9, box.y + 9);
  for (let i = 0; i < 4; i++) await page.mouse.wheel(0, -120);
  await page.waitForTimeout(1500);
  await page.locator('.mark[data-shot="across-the-street"]').hover();
  await page.waitForTimeout(300);
  await page.screenshot({ path: 'tests/artifacts/town-map-close.png' });
});

test('where clicks on buildings and open ground land', async ({ page }) => {
  test.slow();
  await openApp(page);
  await page.getByRole('button', { name: 'Play or pause' }).click();
  const pictures: { label: string; png: string }[] = [];
  for (const [label, x, z] of [
    ['The diner', -5, 16.2],
    ['The hall', -18, 33],
    ['Motel, a room', -224, -27],
    ['Apartments, north block', -95, -128],
    ['A house on Maple Ct', 190, 70],
    ['The school', -8, 52],
    ['Car park building', -88, 34],
    ['Lake Rd', 25, -254],
    ['Out on the lake', 60, -342],
  ] as const) {
    await page.keyboard.press('m');
    const box = await page.locator('.map-field').evaluate((element) => {
      const { x, y } = element.getBoundingClientRect();
      return { x, y, width: element.clientWidth, height: element.clientHeight };
    });
    const at = toMap(viewOf(TOWN_AREA, box), box, x, z);
    await page.mouse.click(Math.round(box.x + at.x), Math.round(box.y + at.y));
    await page.waitForTimeout(700);
    pictures.push({ label, png: (await page.locator('#screen').screenshot()).toString('base64') });
  }
  await page.setViewportSize({ width: 1500, height: 924 });
  await page.setContent(
    `<body style="margin:0;background:#000;color:#d8d3c8;font:14px/26px sans-serif;display:grid;grid-template-columns:repeat(3,500px)">${pictures
      .map(({ label, png }) => `<div>${label}<img width="500" src="data:image/png;base64,${png}" style="display:block"></div>`)
      .join('')}</body>`,
  );
  await page.screenshot({ path: 'tests/artifacts/town-map-landings.png' });
});
