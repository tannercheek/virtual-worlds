import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only the overlook uses (step 4.9), drawn pixel by pixel like the town's own (DESIGN
 * §7). The notice uses the trail map's faded paper and ink, so the two signs read as one
 * park service's, long forgotten.
 */

const PAPER: Rgb = [150, 146, 127];
const INK: Rgb = [82, 80, 76];

function clamp(n: number, size: number): number {
  return Math.max(0, Math.min(size - 1, n));
}

/**
 * The overlook's notice (DESIGN §9: no legible text): a heading bar and rows of squiggle lines
 * gone grey, a faint outline of the lake and its hills in one corner, rain stains running down.
 * 32 × 32 px over 1.0 × 0.75 m.
 */
function notice(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill(PAPER, 10, rng);
  // The heading: a darker bar of blocky marks, too worn to read. y grows upward.
  for (let x = 4; x < 28; x++) {
    if (x % 4 === 3) continue;
    for (let y = 26; y < 29; y++) if (rng() < 0.8) buffer.px(x, y, shade(INK, 10 + randomInt(rng, 10)));
  }
  // Rows of squiggle "text", shorter on the right where the picture is.
  for (let row = 0; row < 7; row++) {
    const y = 21 - row * 3;
    const end = row < 4 ? 17 : 28;
    for (let x = 4; x < end; x++) {
      if (rng() < 0.22) continue;
      buffer.px(x, clamp(y + (x % 3 === 0 ? 1 : 0), 32), shade(INK, 30 + randomInt(rng, 18)));
    }
  }
  // The picture: hills over a lake's shore, in faint outline.
  for (let x = 19; x < 29; x++) {
    buffer.px(x, clamp(Math.round(17 + Math.sin((x - 19) / 1.6) * 2), 32), shade(INK, 36));
    if (x % 2 === 0) buffer.px(x, 12, shade(INK, 40));
  }
  // Rain stains running down from the top edge.
  for (let s = 0; s < 7; s++) {
    const x = randomInt(rng, 32);
    const length = 6 + randomInt(rng, 14);
    for (let k = 0; k < length; k++) buffer.px(x, 31 - k, shade(PAPER, -22 + k));
  }
  return buffer;
}

const RECIPES = {
  notice: { seed: 0x4901, draw: notice },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type LakesideTextureName = keyof typeof RECIPES;
export const LAKESIDE_TEXTURES = Object.keys(RECIPES) as LakesideTextureName[];

/** Seeded per name, so each is the same every launch. */
export function drawLakesideTexture(name: LakesideTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
