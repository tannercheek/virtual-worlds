import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only the forest uses (step 4.8), drawn pixel by pixel like the town's own (DESIGN
 * §7). Colours from DESIGN §4.3: the grass's two greens and the pine needles' for the ferns;
 * the beige siding's pale beige for the map's faded paper, with lines in its joint grey.
 */

const FERN_GREENS: readonly Rgb[] = [[44, 56, 36], [66, 80, 48], [54, 64, 40], [30, 42, 32]];

/**
 * A fern seen side on, for cut-out cards (32 × 32 px over about 1 × 0.75 m): fronds arching
 * out from one root at the bottom middle, each a stem with little leaves either side, thinning
 * to the tip. Clear everywhere else. y grows upward.
 */
function fern(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  const fronds = 8 + randomInt(rng, 3);
  for (let f = 0; f < fronds; f++) {
    // Fanned out from upright to nearly flat on either side.
    const lean = ((f + rng() * 0.6) / fronds - 0.5) * 2.6;
    const length = 14 + rng() * 14;
    const color = FERN_GREENS[randomInt(rng, FERN_GREENS.length)] ?? [44, 56, 36];
    let [x, y] = [15.5, 0];
    let angle = lean * 0.6;
    for (let step = 0; step < length; step++) {
      // Arching over: the frond leans further the longer it gets.
      angle += lean * 0.045;
      x += Math.sin(angle);
      y += Math.cos(angle) * (1 - step / (length * 2.4));
      const [px, py] = [Math.round(x), Math.round(y)];
      buffer.px(clamp(px), clamp(py), shade(color, -4));
      // Little leaves either side of the stem, shorter towards the tip.
      const leaf = Math.round(3 * (1 - step / length));
      if (step > 1 && leaf > 0 && step % 2 === 0) {
        for (let k = 1; k <= leaf; k++) {
          const light = (rng() - 0.5) * 12 + 4;
          buffer.px(clamp(px - Math.round(Math.cos(angle) * k)), clamp(py + Math.round(Math.sin(angle) * k) - 1), shade(color, light));
          buffer.px(clamp(px + Math.round(Math.cos(angle) * k)), clamp(py - Math.round(Math.sin(angle) * k) - 1), shade(color, light));
        }
      }
    }
  }
  return buffer;
}

function clamp(n: number): number {
  return Math.max(0, Math.min(31, n));
}

const PAPER: Rgb = [150, 146, 127];
const INK: Rgb = [82, 80, 76];

/**
 * The trail sign's map, gone blank (DESIGN §14): faded paper behind scratched plastic, only the
 * ghost of a winding line, a lake's shore and a few contour rings left, and no words at all.
 * 32 × 32 px over 0.9 × 0.7 m. The frame round it is built from wood.
 */
function trailMap(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill(PAPER, 10, rng);
  // Sun-bleached towards the top, damp-stained up from the bottom.
  for (let x = 0; x < 32; x++) {
    const stain = 3 + randomInt(rng, 6);
    for (let y = 0; y < stain; y++) buffer.px(x, y, shade(PAPER, -18 - randomInt(rng, 10) + y * 2));
  }
  const faint = () => shade(INK, 34 + randomInt(rng, 16));
  // Contour rings round a low hill, mostly worn away.
  for (const radius of [4, 7, 10]) {
    for (let a = 0; a < 40; a++) {
      if (rng() < 0.45) continue;
      const angle = (a / 40) * Math.PI * 2;
      buffer.px(clamp(Math.round(20 + Math.cos(angle) * radius * 1.2)), clamp(Math.round(14 + Math.sin(angle) * radius)), faint());
    }
  }
  // The trail's dotted line, wandering up the map.
  let x = 9;
  for (let y = 3; y < 29; y++) {
    x += randomInt(rng, 3) - 1;
    if (y % 2 === 0) buffer.px(clamp(x), y, shade(INK, 18));
  }
  // A lake's shore along the top.
  for (let sx = 0; sx < 32; sx++) if (rng() < 0.7) buffer.px(sx, clamp(27 + Math.round(Math.sin(sx / 4) * 1.5)), faint());
  // Scratches across the plastic.
  for (let s = 0; s < 6; s++) {
    let [sx, sy] = [randomInt(rng, 32), randomInt(rng, 32)];
    for (let k = 0; k < 6; k++) buffer.px(clamp(sx++), clamp(sy--), shade(PAPER, 16));
  }
  return buffer;
}

const RECIPES = {
  fern: { seed: 0x4801, draw: fern },
  trailMap: { seed: 0x4802, draw: trailMap },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type ForestTextureName = keyof typeof RECIPES;
export const FOREST_TEXTURES = Object.keys(RECIPES) as ForestTextureName[];

/** Seeded per name, so each is the same every launch. */
export function drawForestTexture(name: ForestTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
