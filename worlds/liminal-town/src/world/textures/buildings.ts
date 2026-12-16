import type { Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from './pixel-buffer';

export function brick(base: Rgb, mortar: Rgb) {
  return (rng: Rng): PixelBuffer => {
    const buffer = new PixelBuffer(64, 64);
    buffer.fill(mortar, 8, rng);
    for (let row = 0; row < 8; row++) {
      const offset = row % 2 === 0 ? 0 : 8;
      // The fifth brick wraps round, to fill the gap that shifted rows leave at the edge.
      for (let column = 0; column < 5; column++) {
        const vary = (rng() - 0.5) * 24;
        const color: Rgb = [base[0] + vary, base[1] + vary * 0.5, base[2] + vary * 0.4];
        buffer.rect(column * 16 + offset + 1, row * 8 + 1, 15, 7, color, 10, rng);
      }
    }
    return buffer;
  };
}

export function stucco(color: Rgb, noise: number) {
  return (rng: Rng): PixelBuffer => {
    const buffer = new PixelBuffer(64, 64);
    buffer.fill(color, noise, rng);
    const grime: Rgb = [color[0] - 22, color[1] - 22, color[2] - 20];
    for (let streak = 0; streak < 6; streak++) {
      const x = randomInt(rng, 64);
      const width = Math.floor(2 + rng() * 4);
      // Streaks hang down from the top (SPEC D14). As in the prototype, the length is picked
      // again on every row, so few streaks get near the longest possible length.
      for (let y = 0; y < 10 + rng() * 30; y++) {
        buffer.rect(x, 63 - y, width, 1, grime);
      }
    }
    return buffer;
  };
}

export function siding(color: Rgb) {
  return (rng: Rng): PixelBuffer => {
    const buffer = new PixelBuffer(64, 64);
    for (let y = 0; y < 64; y++) {
      const plankRow = y % 8;
      const shadow = plankRow === 0 ? -34 : plankRow === 1 ? -12 : 0;
      buffer.rect(0, y, 64, 1, shade(color, shadow), 8, rng);
    }
    return buffer;
  };
}

export function shingles(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 64);
  for (let y = 0; y < 64; y++) {
    const offset = Math.floor(y / 8) % 2 === 0 ? 0 : 6;
    for (let x = 0; x < 64; x++) {
      const isEdge = y % 8 === 0 || (x + offset) % 12 === 0;
      const noise = (rng() - 0.5) * 10;
      buffer.px(x, y, isEdge ? [30, 28, 28] : shade([58, 52, 52], noise));
    }
  }
  return buffer;
}

export function corrugated(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  for (let x = 0; x < 32; x++) {
    const value = x % 4 < 2 ? 112 : 82;
    for (let y = 0; y < 32; y++) {
      buffer.px(x, y, [value + (rng() - 0.5) * 6, value + 2, value - 2]);
    }
  }
  return buffer;
}

/** Alpha 255 is the frame. Alpha 128 is glass, coloured with the blinds seen when it's lit. */
export function windowPane(): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  for (let y = 0; y < 32; y++) {
    const blind = y % 3 === 0 ? 120 : 205;
    for (let x = 0; x < 32; x++) {
      const isEdge = x < 2 || x > 29 || y < 2 || y > 29;
      const isBar = x === 15 || x === 16 || y === 20;
      if (isEdge || isBar) buffer.px(x, y, [66, 64, 60]);
      else buffer.px(x, y, [blind, blind, blind], 128);
    }
  }
  return buffer;
}

/** The row of washing machines behind the laundromat's front window. */
export function laundromat(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(128, 64);
  buffer.fill([188, 204, 194], 6, rng);
  buffer.rect(0, 0, 128, 9, [140, 142, 132], 8, rng);
  for (let machine = 0; machine < 8; machine++) {
    const x = 3 + machine * 16;
    buffer.rect(x, 9, 14, 17, [214, 216, 210], 6, rng);
    buffer.circle(x + 7, 17, 4, [58, 68, 74]);
    buffer.circle(x + 7, 17, 2, [90, 104, 110]);
    buffer.rect(x, 24, 14, 2, [150, 150, 146]);
  }
  const ceilingTube: Rgb = [255, 255, 250];
  buffer.rect(0, 56, 128, 3, ceilingTube);
  for (let x = 0; x < 128; x += 32) buffer.rect(x, 0, 2, 64, [50, 52, 54]);
  return buffer;
}
