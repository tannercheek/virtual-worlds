/** Runs in the page, served by Vite. Draws the sky with and without its glow, and over a loop. */
import type { Shot } from '../../../src/engine/io';
import { compare, readPixels, type Difference } from './pixels';

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

function draw(t01: number): Uint8Array {
  const { town, canvas } = app();
  town.renderer.render(t01, 0);
  return readPixels(canvas);
}

/** The mean of one pixel row's channels, 0 is the top of the picture. */
function rowLight(pixels: Uint8Array, width: number, height: number, fromTop: number): number {
  const row = height - 1 - fromTop;
  let sum = 0;
  for (let x = 0; x < width; x++) {
    const i = (row * width + x) * 4;
    sum += (pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0);
  }
  return sum / (width * 3);
}

export interface SeamResult {
  seam: Difference;
  /** The beacon's frame against the half-loop one: the beacon is off in one of them. */
  midway: Difference;
}

/** The mast in view, with rain and wind at full: t01 = 0 against t01 = 1. */
export function skySeam(view: View): SeamResult {
  const { town } = app();
  Object.assign(town.params, { rain: 1, wind: 1, horizonGlow: 1 });
  town.fly.setView(view);
  const start = draw(0);
  return { seam: compare(start, draw(1)), midway: compare(start, draw(0.5)) };
}

/** How many frames in a 6 s, 24 fps loop have the beacon showing (counting changed pixels). */
export function beaconFrames(view: View): { lit: number; dark: number } {
  const { town } = app();
  Object.assign(town.params, { loop: 6, fps: 24, rain: 0, snow: 0, wind: 0 });
  town.fly.setView(view);
  const reference = draw(0.26);
  let lit = 0;
  let dark = 0;
  for (let frame = 0; frame < 144; frame++) {
    const { pixels } = compare(reference, draw(frame / 144));
    // 0.26 of a 3-blink loop is in the "off" half, so frames equal to it are dark.
    if (pixels === 0) dark++;
    else lit++;
  }
  return { lit, dark };
}

export interface GlowResult {
  /** Glow 0 against glow 1 high up, where there's no glow to see. */
  highSky: Difference;
  /** The same at the horizon, where there is. */
  horizon: Difference;
  /** The horizon row's light, with no glow and with full glow. */
  horizonLight: { none: number; full: number };
}

/** The glow lights the horizon and leaves the sky overhead alone. */
export function skyGlow(level: View, high: View): GlowResult {
  const { town, canvas } = app();
  Object.assign(town.params, { rain: 0, snow: 0, wind: 0, horizonColor: '#d9a35a' });
  const frames = (view: View) => {
    town.fly.setView(view);
    town.params.horizonGlow = 0;
    const none = draw(0.4);
    town.params.horizonGlow = 1;
    return { none, full: draw(0.4) };
  };
  const up = frames(high);
  const flat = frames(level);
  // A little above the horizon line, which sits a bit above the middle with a lifted view.
  const row = Math.round(canvas.height * 0.42);
  return {
    highSky: compare(up.none, up.full),
    horizon: compare(flat.none, flat.full),
    horizonLight: {
      none: rowLight(flat.none, canvas.width, canvas.height, row),
      full: rowLight(flat.full, canvas.width, canvas.height, row),
    },
  };
}

export interface MeltResult {
  /** Pixels that change when the forest is hidden, in the band just above the horizon. */
  changed: number;
  /** Pixels in that band. */
  band: number;
}

/**
 * Far pines lost in the fog shouldn't stand out pale against the far land the sky draws behind
 * them. Hides the forest and counts what changes in the rows just above
 * the horizon (the camera looks level, so the horizon is the middle row).
 */
export function forestMelt(view: View, look: Record<string, number | string>): MeltResult {
  const { town, canvas } = app();
  Object.assign(town.params, { rain: 0, snow: 0, wind: 0, grain: 0, dither: 0 }, look);
  town.renderer.post.apply(town.params);
  town.fly.setView({ ...view, pitch: 0 });
  const forest = town.scene.getObjectByName('buildForest');
  if (!forest) throw new Error('No forest.');
  const shown = draw(0.4);
  forest.visible = false;
  const hidden = draw(0.4);
  forest.visible = true;
  const { width, height } = canvas;
  const middle = Math.floor(height / 2);
  let changed = 0;
  let band = 0;
  // From the horizon up about 2°, where the treeline stands. readPixels counts rows from the bottom.
  for (let row = middle + 1; row <= middle + 10; row++) {
    for (let x = 0; x < width; x++) {
      const i = (row * width + x) * 4;
      band++;
      const gap = Math.max(
        Math.abs((shown[i] ?? 0) - (hidden[i] ?? 0)),
        Math.abs((shown[i + 1] ?? 0) - (hidden[i + 1] ?? 0)),
        Math.abs((shown[i + 2] ?? 0) - (hidden[i + 2] ?? 0)),
      );
      if (gap > 2) changed++;
    }
  }
  return { changed, band };
}

/**
 * Everything the far land could show, changed at once: the glow from nothing to full, and the
 * water tower and the radio mast moved to stand right behind what the camera looks at. Counts
 * the pixels that change in the rows around the horizon. With the view's horizon covered by
 * buildings, none should: nothing in town can be seen through, however thick the fog.
 * (Higher up, over the roofs, the sky and the far pines do change, as they should.)
 */
export function throughTheTown(view: View, look: Record<string, number | string>): MeltResult {
  const { town, canvas } = app();
  Object.assign(town.params, { rain: 0, snow: 0, wind: 0, grain: 0, dither: 0, horizonGlow: 0 }, look);
  town.renderer.post.apply(town.params);
  town.fly.setView({ ...view, pitch: 0 });
  const plain = draw(0.4);
  const { uTower, uMast } = town.psxGlobals;
  const tower = uTower.value.clone();
  const mast = uMast.value.clone();
  // Straight ahead, flat: yaw 0 looks north (−z), and turning left is positive.
  const ahead = [-Math.sin(view.yaw), -Math.cos(view.yaw)] as const;
  const [x, , z] = view.p;
  uTower.value.set(x + ahead[0] * 300, z + ahead[1] * 300);
  uMast.value.set(x + ahead[0] * 500, z + ahead[1] * 500);
  town.params.horizonGlow = 1;
  const changedFrame = draw(0.4);
  uTower.value.copy(tower);
  uMast.value.copy(mast);
  town.params.horizonGlow = 0;
  const { width, height } = canvas;
  const middle = Math.floor(height / 2);
  let changed = 0;
  let band = 0;
  // From a little below the horizon to about 1.3° above it: the buildings, below the roofs.
  for (let row = middle - 6; row <= middle + 8; row++) {
    for (let x = 0; x < width; x++) {
      const i = (row * width + x) * 4;
      band++;
      if (
        plain[i] !== changedFrame[i] ||
        plain[i + 1] !== changedFrame[i + 1] ||
        plain[i + 2] !== changedFrame[i + 2]
      )
        changed++;
    }
  }
  return { changed, band };
}
