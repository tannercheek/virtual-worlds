import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only the suburbs use (step 4.6), drawn pixel by pixel like the town's own (DESIGN
 * §7). Colours from DESIGN §4.3: the beige siding's paint for the garage doors.
 */

const BEIGE: Rgb = [150, 146, 127];
const FRAME: Rgb = [70, 68, 62];

/**
 * A house's garage door, the up-and-over kind in four sections: beige paint gone grey, a dark
 * line between the sections, a row of small dark windows in the top one, a handle, and dirt
 * splashed up from the drive. 32 × 32 px over the door's 2.6 × 2.2 m, about 8 cm a texel,
 * coarse like the street's signs, so the sections read from across the road.
 */
function garageDoor(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill(BEIGE, 8, rng);
  // Four sections, each with a raised panel per quarter of the width.
  for (let section = 0; section < 4; section++) {
    const y0 = section * 8;
    buffer.rect(0, y0, 32, 1, shade(BEIGE, -26));
    for (let panel = 0; panel < 4; panel++) {
      const x0 = 1 + panel * 8;
      buffer.rect(x0 + 1, y0 + 2, 6, 1, shade(BEIGE, 10));
      buffer.rect(x0 + 1, y0 + 6, 6, 1, shade(BEIGE, -14));
    }
  }
  // Little windows across the top section, dark as the garage behind them.
  for (let panel = 0; panel < 4; panel++) buffer.rect(2 + panel * 8, 26, 5, 3, [44, 46, 50]);
  buffer.rect(14, 10, 4, 1, [96, 94, 88]);
  // Dirt from the drive, rising up the bottom section.
  for (let x = 0; x < 32; x++) {
    const height = 1 + randomInt(rng, 4);
    for (let y = 0; y < height; y++) if (rng() < 0.6) buffer.px(x, y, shade(BEIGE, -22 - randomInt(rng, 12)));
  }
  // The frame round it.
  buffer.rect(0, 0, 1, 32, FRAME);
  buffer.rect(31, 0, 1, 32, FRAME);
  buffer.rect(0, 31, 32, 1, FRAME);
  return buffer;
}

const RECIPES = {
  garageDoor: { seed: 0x4601, draw: garageDoor },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type SuburbsTextureName = keyof typeof RECIPES;
export const SUBURBS_TEXTURES = Object.keys(RECIPES) as SuburbsTextureName[];

/** Seeded per name, so each is the same every launch. */
export function drawSuburbsTexture(name: SuburbsTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
