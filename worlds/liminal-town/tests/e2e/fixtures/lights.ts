/** Runs in the page, served by Vite, against the app's own test scene. */
import { Vector3 } from 'three';
import { readPixels } from './pixels';

type Point = readonly [x: number, y: number, z: number];

function town() {
  const found = window.__town;
  if (!found) throw new Error('The app has no test hooks.');
  return found;
}

/**
 * Draws frame `t01` and returns the average brightness (0–255, the mean of red, green and
 * blue) of a small square of pixels around where each point lands on screen. The square
 * evens out the texture and the dither.
 */
export function brightnessAt(points: readonly Point[], t01 = 0, radius = 2): number[] {
  const { renderer, fly } = town();
  const canvas = document.querySelector<HTMLCanvasElement>('#screen');
  if (!canvas) throw new Error('The app has no canvas.');
  renderer.render(t01, 0);
  const pixels = readPixels(canvas);
  const { width, height } = canvas;
  fly.camera.updateMatrixWorld();

  return points.map((point) => {
    const onScreen = new Vector3(...point).project(fly.camera);
    // readPixels starts at the bottom row.
    const cx = Math.round(((onScreen.x + 1) / 2) * width);
    const cy = Math.round(((onScreen.y + 1) / 2) * height);
    let total = 0;
    let count = 0;
    for (let y = cy - radius; y <= cy + radius; y++) {
      for (let x = cx - radius; x <= cx + radius; x++) {
        if (x < 0 || y < 0 || x >= width || y >= height) throw new Error('Point is off screen.');
        const i = (y * width + x) * 4;
        total += ((pixels[i] ?? 0) + (pixels[i + 1] ?? 0) + (pixels[i + 2] ?? 0)) / 3;
        count++;
      }
    }
    return total / count;
  });
}
