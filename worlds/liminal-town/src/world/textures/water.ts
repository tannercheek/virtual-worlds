import type { Rng } from '../../engine/clock';
import { PixelBuffer } from './pixel-buffer';

const SIZE = 64;
/** Lattice cells across the texture, and how much each adds: big swells, then finer chop. */
const OCTAVES = [
  [4, 1],
  [8, 0.55],
  [16, 0.3],
] as const;

/**
 * Ripples for still water (SPEC §6.8). It isn't a picture: red and green are how far the
 * surface tilts east and south at each texel (128 is flat), and blue is how high it stands,
 * which the lamps' streaks glint on. The heights repeat at every edge, so the water tiles
 * without a seam and can scroll a whole tile per loop.
 */
export function waterRipples(rng: Rng): PixelBuffer {
  const lattices = OCTAVES.map(([cells]) => Float32Array.from({ length: cells * cells }, () => rng()));
  const heights = new Float32Array(SIZE * SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let height = 0;
      OCTAVES.forEach(([cells, weight], i) => {
        height += weight * smoothLattice(lattices[i] ?? new Float32Array(1), cells, (x / SIZE) * cells, (y / SIZE) * cells);
      });
      heights[y * SIZE + x] = height;
    }
  }

  const at = (x: number, y: number) => heights[((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)] ?? 0;
  const tilts: [number, number][] = [];
  let steepest = 1e-6;
  let low = Infinity;
  let high = -Infinity;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const tilt: [number, number] = [at(x + 1, y) - at(x - 1, y), at(x, y + 1) - at(x, y - 1)];
      tilts.push(tilt);
      steepest = Math.max(steepest, Math.abs(tilt[0]), Math.abs(tilt[1]));
      low = Math.min(low, at(x, y));
      high = Math.max(high, at(x, y));
    }
  }

  const buffer = new PixelBuffer(SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const [east, south] = tilts[y * SIZE + x] ?? [0, 0];
      const height = (at(x, y) - low) / Math.max(high - low, 1e-6);
      buffer.px(x, y, [128 + (east / steepest) * 127, 128 + (south / steepest) * 127, height * 255]);
    }
  }
  return buffer;
}

/** Random heights on a `cells` × `cells` lattice that wraps, joined by smooth slopes. */
function smoothLattice(lattice: Float32Array, cells: number, x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const sx = smooth(x - ix);
  const sy = smooth(y - iy);
  const at = (i: number, j: number) => lattice[(j % cells) * cells + (i % cells)] ?? 0;
  const bottom = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx;
  const top = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx;
  return bottom + (top - bottom) * sy;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}
