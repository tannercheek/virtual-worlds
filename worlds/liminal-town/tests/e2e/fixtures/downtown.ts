/** Runs in the page, served by Vite. Draws one view in one mood and measures the picture. */
import type { Shot } from '../../../src/engine/io';
import type { Params } from '../../../src/state/params';
import { readPixels } from './pixels';

export interface FrameStats {
  /** Average brightness, 0–255. */
  mean: number;
  /** Share of pixels that are pure black or pure white (DESIGN §17: no such frames). */
  black: number;
  white: number;
  drawCalls: number;
}

export function frameStats(view: Pick<Shot, 'p' | 'yaw' | 'pitch' | 'fov'>, look: Partial<Params>): FrameStats {
  const town = window.__town;
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!town || !canvas) throw new Error('The app has no test hooks.');
  const defaults = { ...town.params };
  Object.assign(town.params, look);
  town.fly.setView(view);
  town.renderer.post.apply(town.params);
  town.renderer.render(0.37, 0);
  const pixels = readPixels(canvas);
  const drawCalls = town.renderer.stats.calls;
  Object.assign(town.params, defaults);
  town.renderer.post.apply(town.params);

  let sum = 0;
  let black = 0;
  let white = 0;
  const count = pixels.length / 4;
  for (let i = 0; i < pixels.length; i += 4) {
    const [r = 0, g = 0, b = 0] = [pixels[i], pixels[i + 1], pixels[i + 2]];
    sum += (r + g + b) / 3;
    if (r === 0 && g === 0 && b === 0) black++;
    if (r === 255 && g === 255 && b === 255) white++;
  }
  return { mean: sum / count, black: black / count, white: white / count, drawCalls };
}
