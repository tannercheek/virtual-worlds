import { test } from '@playwright/test';
import { GUIDE_SHAPES } from '../../src/ui/frame-guides';
import { openApp } from './helpers';

test('frame guides: the four shapes over a night shot and a snow shot', async ({ page }) => {
  test.slow();
  await openApp(page);
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole('button', { name: 'Across the street', exact: true }).click();
  await page.getByRole('button', { name: 'Play or pause' }).click();
  const tiles: { label: string; png: string }[] = [];
  for (const [mood, name] of [['sodium-night', 'Sodium night'], ['cold-snow', 'Cold snow']] as const) {
    await page.locator('#p-mood').selectOption(mood);
    for (const shape of Object.keys(GUIDE_SHAPES)) {
      await page.getByLabel('Frame guide').selectOption(shape);
      await page.mouse.move(0, 0);
      const png = await page.locator('#screen').screenshot();
      tiles.push({ label: `${name}, ${shape}`, png: png.toString('base64') });
    }
  }
  // Tiles at full size, so the thin lines look as they do in the app.
  const size = await page.locator('#screen').boundingBox();
  const width = Math.round(size?.width ?? 960);
  const height = Math.round(size?.height ?? 540);
  await page.setViewportSize({ width: width * 2, height: (height + 24) * 4 });
  await page.setContent(
    `<body style="margin:0;background:#000;color:#d8d3c8;font:14px/24px sans-serif;display:grid;grid-template-columns:${width}px ${width}px;grid-auto-flow:column;grid-template-rows:repeat(4,auto)">${tiles
      .map(({ label, png }) => `<figure style="margin:0"><div>${label}</div><img width="${width}" height="${height}" src="data:image/png;base64,${png}" style="display:block"></figure>`)
      .join('')}</body>`,
  );
  await page.screenshot({ path: 'tests/artifacts/frame-guides.png' });
});
