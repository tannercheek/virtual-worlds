import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import builtinShots from '../../presets/shots.json' with { type: 'json' };
import { openPrototype, type PrototypeHooks } from './prototype-page';

/**
 * Renders the prototype's 7 shots at its default settings, at the start of the loop, and
 * saves them as the golden images the parity test compares the app with. Run it with
 * `npm run golden`; the images are committed, so it's only needed if the reference changes.
 */
test('golden images from the prototype', async ({ page }) => {
  await openPrototype(page);
  mkdirSync('tests/golden', { recursive: true });

  const names = await page.evaluate(() =>
    (window.__town as unknown as PrototypeHooks).SHOTS.map((shot) => shot.name),
  );
  // The built-in shots copy the prototype's, in the same order.
  expect(names).toEqual(builtinShots.map((shot) => shot.name));

  for (const [index, shot] of builtinShots.entries()) {
    const png = await page.evaluate((i) => {
      const prototype = window.__town as unknown as PrototypeHooks;
      prototype.pause();
      prototype.setShot(i);
      prototype.render(0, 0);
      // Straight after drawing, before the prototype's own loop can draw again.
      const canvas = document.querySelector<HTMLCanvasElement>('#c');
      if (!canvas) throw new Error('The prototype has no canvas.');
      return canvas.toDataURL('image/png');
    }, index);
    writeFileSync(`tests/golden/${shot.id}.png`, Buffer.from(png.split(',')[1] ?? '', 'base64'));
  }
});
