import type { Rng } from '../../engine/clock';
import { PixelBuffer, shade } from './pixel-buffer';

export function checkerFloor(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) {
      const isDark = (Math.floor(x / 8) + Math.floor(y / 8)) % 2 === 1;
      buffer.px(x, y, shade(isDark ? [44, 44, 46] : [188, 182, 166], (rng() - 0.5) * 10));
    }
  }
  return buffer;
}

/** Green tiles up to a dark rail, with cream paint above. */
export function dinerWall(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 64);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const noise = (rng() - 0.5) * 8;
      const isGrout = x % 4 === 0 || y % 4 === 0;
      if (y >= 24) buffer.px(x, y, shade([192, 182, 156], noise));
      else if (y >= 22) buffer.px(x, y, [58, 88, 78]);
      else buffer.px(x, y, isGrout ? [104, 128, 116] : shade([132, 166, 146], noise));
    }
  }
  return buffer;
}

export function ceilingTiles(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill([176, 172, 162], 8, rng);
  buffer.joints([118, 116, 110]);
  buffer.specks(40, [150, 148, 140], rng);
  return buffer;
}

export function formica(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 16);
  buffer.fill([172, 166, 150], 10, rng);
  buffer.specks(20, [120, 116, 104], rng);
  return buffer;
}
