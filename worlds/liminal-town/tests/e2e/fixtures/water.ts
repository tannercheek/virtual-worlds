/** Runs in the page, served by Vite. Draws the water over a loop, and finds it in the picture. */
import type { Shot } from '../../../src/engine/io';
import type { Params } from '../../../src/state/params';
import { compare, readPixels, type Difference } from './pixels';

type View = Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>;

function app() {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  return { town, canvas };
}

/** Frame 0 every time, so the grain is the same and only the place in the loop differs. */
function draw(t01: number): Uint8Array {
  const { town, canvas } = app();
  town.renderer.render(t01, 0);
  return readPixels(canvas);
}

function showWater(shown: boolean): void {
  app().town.scene.traverse((object) => {
    if (object.name === 'water') object.visible = shown;
  });
}

export interface Seam {
  seam: Difference;
  midway: Difference;
  /** Pixels that are water, so the test knows the water was in view. */
  water: number;
}

/** Rain and wind at full over the water: t01 = 0 against t01 = 1, and against the middle. */
export function waterSeam(view: View): Seam {
  const { town } = app();
  Object.assign(town.params, { rain: 1, wind: 1 });
  town.fly.setView(view);
  const start = draw(0);
  const seam = compare(start, draw(1));
  const midway = compare(start, draw(0.5));
  return { seam, midway, water: waterPixels(0.5).length };
}

/** Where the water is in the picture: the pixels that change when it's hidden. */
function waterPixels(t01: number): number[] {
  const shown = draw(t01);
  showWater(false);
  const hidden = draw(t01);
  showWater(true);
  const found: number[] = [];
  for (let i = 0; i < shown.length; i += 4) {
    if (shown[i] !== hidden[i] || shown[i + 1] !== hidden[i + 1] || shown[i + 2] !== hidden[i + 2]) found.push(i);
  }
  return found;
}

export interface WaterLight {
  /** Water pixels found. */
  pixels: number;
  /** Their average brightness, 0–255. */
  mean: number;
  /** The brightest channel of any of them, 0–255. */
  brightest: number;
  /** Share of them brighter than 200 in any channel. */
  blown: number;
}

/** How bright the water is in this view and look, over a few points in the loop. */
export function waterLight(view: View, look: Partial<Params>): WaterLight {
  const { town } = app();
  Object.assign(town.params, look);
  town.renderer.post.apply(town.params);
  town.fly.setView(view);
  let pixels = 0;
  let sum = 0;
  let brightest = 0;
  let blown = 0;
  for (const t01 of [0, 0.25, 0.5, 0.75]) {
    const indices = waterPixels(t01);
    const frame = draw(t01);
    for (const i of indices) {
      const [r, g, b] = [frame[i] ?? 0, frame[i + 1] ?? 0, frame[i + 2] ?? 0];
      sum += (r + g + b) / 3;
      const top = Math.max(r, g, b);
      brightest = Math.max(brightest, top);
      if (top > 200) blown++;
    }
    pixels += indices.length;
  }
  return { pixels, mean: sum / Math.max(pixels, 1), brightest, blown: blown / Math.max(pixels, 1) };
}
