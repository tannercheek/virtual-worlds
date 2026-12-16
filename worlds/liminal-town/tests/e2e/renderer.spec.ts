import { expect, test, type Page } from '@playwright/test';
import { openApp, watchForProblems } from './helpers';

// Held in a variable so TypeScript doesn't look for this dev-server address on disk.
const GRADIENT_MODULE = '/tests/e2e/fixtures/gradient.ts';
type Gradient = typeof import('./fixtures/gradient');

const SIZES = [
  { height: 216, width: 384 },
  { height: 270, width: 480 },
  { height: 360, width: 640 },
  { height: 540, width: 960 },
] as const;

let problems: string[] = [];

test.beforeEach(async ({ page }) => {
  problems = watchForProblems(page);
  await openApp(page);
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

/** How many different colours the app's canvas shows. A blank canvas has one. */
function countColors(page: Page): Promise<number> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#screen');
    const gl = canvas?.getContext('webgl2');
    if (!canvas || !gl) throw new Error('The app has no WebGL canvas.');
    const bytes = new Uint8Array(canvas.width * canvas.height * 4);
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
    return new Set(new Uint32Array(bytes.buffer)).size;
  });
}

test('the app draws its first picture at the default size', async ({ page }) => {
  await expect(page.locator('#screen')).toHaveJSProperty('width', 480);
  await expect(page.locator('#screen')).toHaveJSProperty('height', 270);
  expect(await countColors(page)).toBeGreaterThan(10);
});

for (const { width, height } of SIZES) {
  test(`the canvas is exactly ${width} × ${height} at that render size`, async ({ page }) => {
    const size = await page.evaluate((newHeight) => {
      const renderer = window.__town?.renderer;
      renderer?.setRenderHeight(newHeight);
      renderer?.render(0, 0);
      const canvas = document.querySelector<HTMLCanvasElement>('#screen');
      return { width: canvas?.width, height: canvas?.height };
    }, height);

    expect(size).toEqual({ width, height });
    expect(await countColors(page)).toBeGreaterThan(10);
    await expect(page.locator('#screen')).toHaveCSS('image-rendering', 'pixelated');
  });
}

test('3 bits leaves only the 8 allowed levels in each colour channel', async ({ page }) => {
  const result = await page.evaluate(async (module) => {
    const { createGradient } = (await import(module)) as Gradient;
    // The channels run at different rates and directions, so each one is really tested.
    const picture = createGradient('#00ff20', '#ff00c0');
    const levelsIn = (pixels: Uint8Array, channel: number) =>
      [...new Set(pixels.filter((_, i) => i % 4 === channel))].sort((a, b) => a - b);

    const plain = picture.draw({ bits: 3, vignette: 0, sat: 1, contrast: 1 }, 0);
    const graded = picture.draw({ bits: 3 }, 0);
    return {
      plain: [0, 1, 2].map((channel) => levelsIn(plain, channel)),
      graded: [0, 1, 2].map((channel) => levelsIn(graded, channel)),
      alpha: levelsIn(graded, 3),
    };
  }, GRADIENT_MODULE);

  const allowed = Array.from({ length: 8 }, (_, level) => Math.round((level / 7) * 255));
  // Red and green cover the full range, so they must use all 8 levels.
  expect(result.plain[0]).toEqual(allowed);
  expect(result.plain[1]).toEqual(allowed);
  for (const levels of [...result.plain, ...result.graded]) {
    expect(levels.length).toBeGreaterThan(1);
    expect(allowed).toEqual(expect.arrayContaining(levels));
  }
  expect(result.alpha).toEqual([255]);
});

test('the same frame is always identical, and only grain changes between frames', async ({
  page,
}) => {
  const result = await page.evaluate(async (module) => {
    const { createGradient } = (await import(module)) as Gradient;
    const picture = createGradient('#000000', '#ffffff');
    const same = (a: Uint8Array, b: Uint8Array) => a.every((value, i) => value === b[i]);

    const first = picture.draw({}, 0);
    const second = picture.draw({}, 1);
    return {
      repeat: same(first, picture.draw({}, 0)),
      nextFrame: same(first, second),
      seedWraps: same(first, picture.draw({}, 997)),
      nextFrameNoGrain: same(picture.draw({ grain: 0 }, 0), picture.draw({ grain: 0 }, 1)),
    };
  }, GRADIENT_MODULE);

  expect(result).toEqual({
    repeat: true,
    nextFrame: false,
    seedWraps: true,
    nextFrameNoGrain: true,
  });
});

test('black lift raises pure black and leaves white alone', async ({ page }) => {
  const result = await page.evaluate(async (module) => {
    const { createGradient } = (await import(module)) as Gradient;
    const clean = { bits: 8, dither: 0, grain: 0, vignette: 0 };
    // The default contrast pushes black below zero, so this also tests the clamp.
    const black = createGradient('#000000', '#000000');
    const white = createGradient('#ffffff', '#ffffff');
    return {
      blackWithoutLift: black.draw({ ...clean, lift: 0 }, 0)[0],
      blackWithLift: black.draw({ ...clean, lift: 0.1 }, 0)[0],
      whiteWithLift: white.draw({ ...clean, contrast: 1, lift: 0.1 }, 0)[0],
    };
  }, GRADIENT_MODULE);

  expect(result).toEqual({ blackWithoutLift: 0, blackWithLift: 26, whiteWithLift: 255 });
});

test('the picture resizes with the window and stays inside the viewport', async ({ page }) => {
  for (const size of [
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
    { width: 1000, height: 500 },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(async () => {
        const view = await page.locator('#view').boundingBox();
        const picture = await page.locator('#screen').boundingBox();
        if (!view || !picture) return 'missing';
        const fits = picture.width <= view.width && picture.height <= view.height;
        const fills = picture.width > view.width * 0.8 || picture.height > view.height * 0.8;
        return fits && fills ? 'fits' : JSON.stringify({ view, picture });
      })
      .toBe('fits');
  }
});

test.describe('on a high-resolution screen', () => {
  test.use({ deviceScaleFactor: 2 });

  test('each picture pixel covers a whole number of real pixels', async ({ page }) => {
    const picture = await page.locator('#screen').boundingBox();
    // The 1110 px wide viewport has 2220 real pixels: room for 4 per picture pixel.
    expect(picture).toMatchObject({ width: (480 * 4) / 2, height: (270 * 4) / 2 });
  });
});

test.describe("in a browser that can't watch real screen pixels, like Safari", () => {
  test.beforeEach(async ({ page }) => {
    // Safari throws when asked for this, which once stopped the picture from ever drawing.
    await page.addInitScript(() => {
      const observe = ResizeObserver.prototype.observe;
      ResizeObserver.prototype.observe = function (target, options) {
        if (options?.box === 'device-pixel-content-box') throw new TypeError('Type error');
        observe.call(this, target, options);
      };
    });
    await openApp(page);
  });

  test('the picture still draws and follows the window', async ({ page }) => {
    await expect(page.locator('#screen')).toHaveJSProperty('width', 480);
    expect(await countColors(page)).toBeGreaterThan(1);

    await page.setViewportSize({ width: 1000, height: 500 });
    await expect
      .poll(async () => (await page.locator('#screen').boundingBox())?.height)
      .toBeLessThanOrEqual(500);
  });
});
