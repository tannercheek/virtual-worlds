import type { Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, type Rgb } from './pixel-buffer';

/** One colour with noise, for materials that need no other detail. */
export function plain(size: number, color: Rgb, noise: number) {
  return (rng: Rng): PixelBuffer => {
    const buffer = new PixelBuffer(size, size);
    buffer.fill(color, noise, rng);
    return buffer;
  };
}

export function asphalt(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 64);
  buffer.fill([66, 66, 68], 16, rng);
  for (let crack = 0; crack < 5; crack++) {
    let x = randomInt(rng, 64);
    let y = randomInt(rng, 64);
    for (let step = 0; step < 30; step++) {
      buffer.px(x, y, [34, 34, 35]);
      x += randomInt(rng, 3) - 1;
      y += randomInt(rng, 3) - 1;
    }
  }
  buffer.specks(60, [80, 80, 80], rng);
  return buffer;
}

export function concrete(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill([118, 116, 110], 12, rng);
  buffer.joints([82, 80, 76]);
  buffer.specks(20, [95, 93, 88], rng);
  return buffer;
}

export function grass(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill([44, 56, 36], 22, rng);
  buffer.specks(70, [66, 80, 48], rng);
  return buffer;
}
