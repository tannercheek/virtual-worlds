/**
 * Runs in the page, served by Vite. Draws a view as the app does, leaving out what the fog has
 * taken (step 5.2, D56), and again with everything in, and compares the two.
 */
import type { Shot } from '../../../src/engine/io';
import { BEYOND_REACH_LAYER, FOG_REACH } from '../../../src/engine/reach';
import type { Params } from '../../../src/state/params';
import { compare, readPixels, type Difference } from './pixels';

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

export interface ReachComparison extends Difference {
  calls: { all: number; leftOut: number };
  triangles: { all: number; leftOut: number };
}

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

interface Drawn {
  pixels: Uint8Array;
  calls: number;
  triangles: number;
}

/** The town's own camera, seeing the far layer too when `everything` is on. */
function draw(t01: number, everything: boolean): Drawn {
  const { town, canvas } = app();
  const { layers } = town.fly.camera;
  if (everything) layers.enable(BEYOND_REACH_LAYER);
  try {
    town.drawAt(t01);
    const pixels = readPixels(canvas);
    return { pixels, ...town.renderer.stats };
  } finally {
    layers.disable(BEYOND_REACH_LAYER);
  }
}

/** Sets `look` over the settings as they were, and the camera to `view`. Returns how to put them back. */
function setUp(view: View, look: Partial<Params>): () => void {
  const { town } = app();
  const kept = { ...town.params };
  Object.assign(town.params, look, { fov: view.fov });
  town.fly.setView(view);
  return () => Object.assign(town.params, kept);
}

export function compareReach(view: View, look: Partial<Params>, t01 = 0.37): ReachComparison {
  const restore = setUp(view, look);
  try {
    const leftOut = draw(t01, false);
    const all = draw(t01, true);
    return {
      ...compare(all.pixels, leftOut.pixels),
      calls: { all: all.calls, leftOut: leftOut.calls },
      triangles: { all: all.triangles, leftOut: leftOut.triangles },
    };
  } finally {
    restore();
  }
}

export interface ReachCase {
  name: string;
  view: View;
  look: Partial<Params>;
}

const SCALE = 2;
const LABEL = 28;

/**
 * For each case: everything drawn, what the fog has taken left out, and where the two differ
 * (in red, over a dimmed copy), at twice the size so single pixels can be seen.
 */
export function reachSheet(cases: readonly ReachCase[]): string {
  const { canvas } = app();
  const cellWidth = canvas.width * SCALE;
  const cellHeight = canvas.height * SCALE;
  const sheet = document.createElement('canvas');
  sheet.width = cellWidth * 3;
  sheet.height = (cellHeight + LABEL) * cases.length;
  const context = sheet.getContext('2d');
  if (!context) throw new Error('No 2D canvas.');
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#111';
  context.fillRect(0, 0, sheet.width, sheet.height);
  context.font = '16px sans-serif';

  const { width, height } = canvas;
  const cell = (pixels: Uint8Array): HTMLCanvasElement => {
    const small = document.createElement('canvas');
    small.width = width;
    small.height = height;
    const image = new ImageData(width, height);
    // WebGL reads bottom row first.
    for (let y = 0; y < height; y++) {
      image.data.set(pixels.subarray((height - 1 - y) * width * 4, (height - y) * width * 4), y * width * 4);
    }
    small.getContext('2d')?.putImageData(image, 0, 0);
    return small;
  };

  cases.forEach(({ name, view, look }, row) => {
    const restore = setUp(view, look);
    let all: Drawn;
    let leftOut: Drawn;
    try {
      all = draw(0.37, true);
      leftOut = draw(0.37, false);
    } finally {
      restore();
    }
    const difference = new Uint8Array(all.pixels.length);
    let changed = 0;
    for (let i = 0; i < difference.length; i += 4) {
      const differs = [0, 1, 2].some((c) => all.pixels[i + c] !== leftOut.pixels[i + c]);
      if (differs) changed++;
      difference[i] = differs ? 255 : (all.pixels[i] ?? 0) * 0.35;
      difference[i + 1] = differs ? 40 : (all.pixels[i + 1] ?? 0) * 0.35;
      difference[i + 2] = differs ? 40 : (all.pixels[i + 2] ?? 0) * 0.35;
      difference[i + 3] = 255;
    }
    const y = row * (cellHeight + LABEL);
    const titles = [
      `${name}: everything drawn (${all.calls} calls, ${Math.round(all.triangles / 1000)}k triangles)`,
      `beyond ${FOG_REACH} m left out (${leftOut.calls} calls, ${Math.round(leftOut.triangles / 1000)}k)`,
      `${changed} of ${width * height} pixels differ (red)`,
    ];
    [all.pixels, leftOut.pixels, difference].forEach((pixels, column) => {
      context.fillStyle = '#ddd';
      context.fillText(titles[column] ?? '', column * cellWidth + 8, y + 19);
      context.drawImage(cell(pixels), column * cellWidth, y + LABEL, cellWidth, cellHeight);
    });
  });
  return sheet.toDataURL('image/png');
}
