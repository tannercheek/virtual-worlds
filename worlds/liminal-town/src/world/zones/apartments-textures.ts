import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only the apartment blocks use (step 4.4), drawn pixel by pixel like the town's own
 * (DESIGN §7): the blocks' concrete panels, the garages' doors, and the apartment's wallpaper
 * and floor. Colours come from DESIGN §4.3's palette.
 */

/**
 * Panel concrete (#7a7c7a): four panels, two across and two up, each 3 m × 2.8 m with its own
 * slightly different shade (DESIGN §4.3), dark seams between them, rust-brown runs down from
 * the joints and a few specks. 128 × 128 px over 6 m × 5.6 m, about 4.5 cm a texel.
 */
function panelConcrete(rng: Rng): PixelBuffer {
  const base: Rgb = [122, 124, 122];
  const buffer = new PixelBuffer(128, 128);
  for (const [x, y] of [[0, 0], [64, 0], [0, 64], [64, 64]] as const) {
    buffer.rect(x, y, 64, 64, shade(base, randomInt(rng, 13) - 6), 7, rng);
  }
  // Runs from the joints: a seam lets water in, and it stains the panel below it.
  for (let i = 0; i < 10; i++) {
    const x = randomInt(rng, 128);
    const top = (randomInt(rng, 2) + 1) * 64 - 1;
    const length = 4 + randomInt(rng, 14);
    for (let y = top; y > top - length; y--) if (rng() < 0.7) buffer.px(x, y, [104, 100, 94]);
  }
  buffer.specks(60, [100, 102, 100], rng);
  buffer.specks(25, [138, 140, 136], rng);
  // The seams, with the sealant line a shade darker than the concrete either side.
  const seam: Rgb = [82, 80, 76];
  for (const at of [0, 64]) {
    buffer.rect(0, at, 128, 1, seam);
    buffer.rect(at, 0, 1, 128, seam);
    buffer.rect(0, at + 1, 128, 1, shade(base, -10));
  }
  return buffer;
}

/** The garages' up-and-over doors in four faded paints (DESIGN §4.3's car paints). */
export const GARAGE_PAINTS: readonly Rgb[] = [
  [90, 106, 92],
  [62, 74, 86],
  [106, 102, 80],
  [122, 52, 56],
];

/**
 * Four garage doors side by side, one per paint: vertical ribs, a handle, a darker frame,
 * and rust and grime rising from the bottom. 128 × 32 px, each door 32 × 32 for 2.4 × 2.1 m.
 */
function garageDoors(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(128, 32);
  GARAGE_PAINTS.forEach((paint, door) => {
    const x0 = door * 32;
    buffer.rect(x0, 0, 32, 32, paint, 8, rng);
    for (let x = x0 + 2; x < x0 + 30; x += 3) buffer.rect(x, 1, 1, 30, shade(paint, -14));
    // The frame and the handle, a little above the middle.
    buffer.rect(x0, 0, 1, 32, [52, 52, 54]);
    buffer.rect(x0 + 31, 0, 1, 32, [52, 52, 54]);
    buffer.rect(x0, 31, 32, 1, [52, 52, 54]);
    buffer.rect(x0 + 14, 17, 4, 1, [150, 146, 136]);
    // Rust and dirt along the bottom, where the snow and rain sit.
    for (let x = x0 + 1; x < x0 + 31; x++) {
      const height = 1 + randomInt(rng, 5);
      for (let y = 0; y < height; y++) if (rng() < 0.6) buffer.px(x, y, rng() < 0.5 ? [96, 66, 48] : shade(paint, -20));
    }
  });
  return buffer;
}

/**
 * The apartment's wallpaper: a faded green-grey (DESIGN §4.3's green-grey stucco) with a small
 * pale diamond print and a darker stripe, gone brown near the floor. 32 × 32 px over 0.9 m.
 */
function wallpaper(rng: Rng): PixelBuffer {
  const base: Rgb = [118, 128, 111];
  const buffer = new PixelBuffer(32, 32);
  buffer.fill(base, 6, rng);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const dx = Math.abs((x % 8) - 4);
      const dy = Math.abs((y % 16) - 8);
      if (dx + dy / 2 === 2) buffer.px(x, y, shade(base, 14));
      if (x % 16 === 0) buffer.px(x, y, shade(base, -12));
    }
  }
  for (let x = 0; x < 32; x++) {
    for (let y = 0; y < 3 + randomInt(rng, 3); y++) if (rng() < 0.4) buffer.px(x, y, shade(base, -16));
  }
  return buffer;
}

/** A worn parquet floor: short oak blocks laid in alternating squares. 32 × 32 px over 0.8 m. */
function parquet(rng: Rng): PixelBuffer {
  const wood: Rgb = [112, 84, 58];
  const buffer = new PixelBuffer(32, 32);
  for (let by = 0; by < 4; by++) {
    for (let bx = 0; bx < 4; bx++) {
      const across = (bx + by) % 2 === 0;
      for (let k = 0; k < 4; k++) {
        const tone = shade(wood, randomInt(rng, 17) - 8);
        if (across) buffer.rect(bx * 8, by * 8 + k * 2, 8, 2, tone, 6, rng);
        else buffer.rect(bx * 8 + k * 2, by * 8, 2, 8, tone, 6, rng);
      }
      buffer.rect(bx * 8, by * 8, 8, 1, shade(wood, -22));
      buffer.rect(bx * 8, by * 8, 1, 8, shade(wood, -22));
    }
  }
  return buffer;
}

const RECIPES = {
  panelConcrete: { seed: 0x4401, draw: panelConcrete },
  garageDoors: { seed: 0x4402, draw: garageDoors },
  apartmentWallpaper: { seed: 0x4403, draw: wallpaper },
  parquet: { seed: 0x4404, draw: parquet },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type ApartmentTextureName = keyof typeof RECIPES;
export const APARTMENT_TEXTURES = Object.keys(RECIPES) as ApartmentTextureName[];

export function drawApartmentTexture(name: ApartmentTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
