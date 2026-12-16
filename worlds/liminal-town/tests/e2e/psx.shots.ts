import { writeFileSync } from 'node:fs';
import { test, type Page } from '@playwright/test';
import { openApp } from './helpers';

const TEXTURES_MODULE = '/tests/e2e/fixtures/textures.ts';
type Textures = typeof import('./fixtures/textures');

function savePng(name: string, dataUrl: string): void {
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  writeFileSync(`tests/artifacts/${name}.png`, Buffer.from(base64, 'base64'));
}

/** Saves the picture at four times its size, so it's 1920 × 1080 with crisp square pixels. */
async function saveScene(page: Page, name: string, snap: number, affine: number): Promise<void> {
  const picture = await page.evaluate(
    (settings) => {
      const screen = document.querySelector<HTMLCanvasElement>('#screen');
      const town = window.__town;
      if (!screen || !town) throw new Error("The app isn't running.");
      town.psxGlobals.uSnap.value = settings.snap;
      town.psxGlobals.uAffine.value = settings.affine;
      town.renderer.render(0, 0);

      const big = document.createElement('canvas');
      big.width = screen.width * 4;
      big.height = screen.height * 4;
      const context = big.getContext('2d');
      if (!context) throw new Error("Couldn't enlarge the picture.");
      context.imageSmoothingEnabled = false;
      context.drawImage(screen, 0, 0, big.width, big.height);
      return big.toDataURL('image/png');
    },
    { snap, affine },
  );
  savePng(name, picture);
}

// Each pair changes one setting. Both use the same frame, so the grain is the same too.
test('wobble and texture warp, on and off', async ({ page }) => {
  await openApp(page);
  await saveScene(page, 'wobble-on', 1, 0.6);
  await saveScene(page, 'wobble-off', 0, 0.6);
  await saveScene(page, 'warp-on', 1, 0.6);
  await saveScene(page, 'warp-off', 1, 0);
});

test('every texture on one sheet', async ({ page }) => {
  await openApp(page);
  const sheet = await page.evaluate(
    async (module) => ((await import(module)) as Textures).textureSheet(),
    TEXTURES_MODULE,
  );
  savePng('textures', sheet);
});
