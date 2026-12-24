import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only the park uses (step 4.5), drawn pixel by pixel like the town's own (DESIGN §7).
 * Colours from DESIGN §4.3: the grass's two greens for the blades, and brown brick's brown for
 * the seed heads, which is as near a dry bulrush as the palette comes.
 */

const GREENS: readonly Rgb[] = [[44, 56, 36], [66, 80, 48], [54, 64, 40]];
const STRAW: Rgb = [106, 102, 80];
const SEED_HEAD: Rgb = [80, 62, 52];

/**
 * Reeds, seen side on, for cut-out cards (32 × 32 px over about 1.6 × 1.5 m, 5 cm a texel):
 * tall blades from the bottom edge, bending a little as they rise, some with dry tips, and a
 * few bulrush heads on bare stalks. Clear everywhere else.
 */
function reeds(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  const blades = 22 + randomInt(rng, 6);
  for (let i = 0; i < blades; i++) {
    let x = 1 + rng() * 30;
    const lean = (rng() - 0.5) * 0.5;
    const tall = Math.floor(14 + rng() * 17);
    const color = GREENS[randomInt(rng, GREENS.length)] ?? [44, 56, 36];
    const dry = rng() < 0.3;
    for (let y = 0; y < tall; y++) {
      // Bending more towards the tip, as a reed does.
      x += lean * (y / tall);
      const tip = dry && y > tall - 5;
      buffer.px(Math.round(Math.max(0, Math.min(31, x))), y, tip ? STRAW : shade(color, (rng() - 0.5) * 10));
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = 3 + randomInt(rng, 26);
    const top = 25 + randomInt(rng, 6);
    for (let y = 0; y < top - 3; y++) buffer.px(x, y, GREENS[0] as Rgb);
    buffer.rect(x, top - 3, 1, 3, SEED_HEAD);
    if (x < 31 && rng() < 0.5) buffer.rect(x + 1, top - 3, 1, 2, shade(SEED_HEAD, -8));
  }
  return buffer;
}

const DRAWERS = { reeds } as const;

export type ParkTextureName = keyof typeof DRAWERS;
export const PARK_TEXTURES = Object.keys(DRAWERS) as ParkTextureName[];

/** Seeded per name, so each is the same every launch. */
export function drawParkTexture(name: ParkTextureName): PixelBuffer {
  return DRAWERS[name](mulberry32(4550 + PARK_TEXTURES.indexOf(name)));
}
