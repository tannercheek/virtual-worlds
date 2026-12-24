import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only the school uses (step 4.7), drawn pixel by pixel like the town's own (DESIGN
 * §7). The scoreboard is blank (DESIGN §14): no words, no numbers.
 */

const PANEL: Rgb = [46, 52, 48];
const CELL: Rgb = [64, 68, 66];
const FRAME: Rgb = [106, 104, 98];

/**
 * The scoreboard's face: a dark painted panel with two big blocks of unlit digit cells, a
 * smaller one between them for the clock, and two blank strips where names would go. Rust and
 * grime run down from the top. 64 × 32 px over 4.8 × 2.2 m, coarse like the town's signs.
 */
function scoreboard(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 32);
  buffer.fill(PANEL, 6, rng);
  // Two-digit scores either side, a four-digit clock in the middle (y grows upward).
  const digits = (x0: number, y0: number, count: number, w: number, h: number) => {
    for (let i = 0; i < count; i++) buffer.rect(x0 + i * (w + 1), y0, w, h, shade(CELL, randomInt(rng, 6) - 3));
  };
  digits(5, 5, 2, 7, 11);
  digits(44, 5, 2, 7, 11);
  digits(23, 9, 4, 4, 7);
  // Blank name strips over the scores.
  buffer.rect(4, 19, 17, 4, [84, 86, 82]);
  buffer.rect(43, 19, 17, 4, [84, 86, 82]);
  // Rust and dirt streaking down from the top edge.
  for (let x = 1; x < 63; x++) {
    if (rng() > 0.35) continue;
    const length = 2 + randomInt(rng, 9);
    for (let k = 0; k < length; k++) if (rng() < 0.7) buffer.px(x, 30 - k, shade([78, 58, 44], -randomInt(rng, 14)));
  }
  buffer.rect(0, 0, 64, 1, FRAME);
  buffer.rect(0, 31, 64, 1, FRAME);
  buffer.rect(0, 0, 1, 32, FRAME);
  buffer.rect(63, 0, 1, 32, FRAME);
  return buffer;
}

const RECIPES = {
  scoreboard: { seed: 0x4701, draw: scoreboard },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type SchoolTextureName = keyof typeof RECIPES;
export const SCHOOL_TEXTURES = Object.keys(RECIPES) as SchoolTextureName[];

/** Seeded per name, so each is the same every launch. */
export function drawSchoolTexture(name: SchoolTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
