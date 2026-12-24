import { expect, test, type JSHandle, type Page } from '@playwright/test';
import { openApp } from './helpers';
import { waitForThumbnails } from './thumbnails';

// The default loop: 6 s at 24 fps.
const LOOP_MS = 6000;
const FRAMES = 144;

/** Opens the app on a fake clock that only moves when a test moves it. */
async function openOnFakeClock(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await openApp(page);
  // The shot thumbnails (step 5.1) borrow the renderer while they're drawn, so they're left
  // to finish first, while the fake clock still runs.
  await waitForThumbnails(page);
  await page.clock.pauseAt(60_000);
}

/** Swaps drawing for a list of what the renderer was given, which fills up as time passes. */
function recordRenders(page: Page): Promise<JSHandle<number[][]>> {
  return page.evaluateHandle(() => {
    const renderer = window.__town?.renderer;
    if (!renderer) throw new Error('The app has no renderer.');
    const calls: number[][] = [];
    renderer.render = (...values) => {
      calls.push(values);
    };
    return calls;
  });
}

/** How far through the loop the preview moved between the first and last calls, with wraps. */
function distance(calls: number[][]): number {
  return calls.slice(1).reduce((total, [t01 = NaN], i) => {
    const step = t01 - (calls[i]?.[0] ?? NaN);
    return total + (step < 0 ? step + 1 : step);
  }, 0);
}

test('the preview plays in real time, and the renderer only gets t01 and the frame', async ({
  page,
}) => {
  await openOnFakeClock(page);
  const handle = await recordRenders(page);
  await page.clock.runFor(LOOP_MS * 1.5);
  const calls = await handle.jsonValue();

  expect(calls.length).toBeGreaterThan(100);
  for (const call of calls) {
    expect(call).toHaveLength(2);
    const [t01 = NaN, frame = NaN] = call;
    expect(t01).toBeGreaterThanOrEqual(0);
    expect(t01).toBeLessThan(1);
    expect(frame).toBe(Math.floor(t01 * FRAMES + 1e-6) % FRAMES);
  }
  // One and a half loops pass through every frame, and go back to the start at least once.
  expect(new Set(calls.map(([, frame]) => frame)).size).toBe(FRAMES);
  expect(distance(calls)).toBeCloseTo(1.5, 1);
});

test('after a long gap the preview carries on instead of jumping ahead', async ({ page }) => {
  await openOnFakeClock(page);
  const handle = await recordRenders(page);
  await page.clock.runFor(100);
  // Like a hidden tab: half a loop passes, but the browser only asks for one frame.
  await page.clock.fastForward(LOOP_MS / 2);
  const calls = await handle.jsonValue();

  expect(calls.length).toBeGreaterThan(1);
  expect(distance(calls)).toBeGreaterThan(0);
  // 0.1 s of normal play, plus at most 0.1 s for the gap, plus a frame to spare.
  expect(distance(calls)).toBeLessThan((100 + 100 + 20) / LOOP_MS);
});

test('a frame looks the same however much the preview has played', async ({ page }) => {
  await openApp(page);

  const result = await page.evaluate(async () => {
    const renderer = window.__town?.renderer;
    const canvas = document.querySelector<HTMLCanvasElement>('#screen');
    const gl = canvas?.getContext('webgl2');
    if (!renderer || !canvas || !gl) throw new Error('The app has no WebGL canvas.');

    const draw = (t01: number, frame: number) => {
      renderer.render(t01, frame);
      const bytes = new Uint8Array(canvas.width * canvas.height * 4);
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      return bytes;
    };
    const same = (a: Uint8Array, b: Uint8Array) => a.every((value, i) => value === b[i]);

    const before = draw(0, 0);
    await new Promise((done) => setTimeout(done, 300));
    const after = draw(0, 0);
    return {
      repeat: same(before, after),
      seam: same(before, draw(1, 0)),
      midpoint: same(before, draw(0.5, 72)),
    };
  });

  expect(result).toEqual({ repeat: true, seam: true, midpoint: false });
});
