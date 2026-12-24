import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Small textures only the props use (step 2.4), drawn pixel by pixel like the town's own
 * (DESIGN §7): no words, no logos. Each has its own seed, so changing one can't change another.
 */

/** A bus timetable: a dark header and rows of squiggles standing in for times (DESIGN §9). */
function timetable(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill([172, 170, 160], 8, rng);
  buffer.rect(0, 26, 32, 6, [44, 60, 72]);
  for (let row = 0; row < 6; row++) {
    const y = 22 - row * 4;
    for (let x = 3; x < 29; x++) {
      if (rng() < 0.72) buffer.px(x, y + (rng() < 0.3 ? 1 : 0), [60, 60, 62]);
    }
  }
  return buffer;
}

/** Dense leaves with no gaps, for a clipped hedge. Pine needles to grass blades (DESIGN §4.3). */
function hedge(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill([30, 42, 32], 6, rng);
  for (let leaf = 0; leaf < 140; leaf++) {
    const light = rng() * 22;
    buffer.circle(randomInt(rng, 32), randomInt(rng, 32), rng() < 0.6 ? 0 : 1, [38 + light, 50 + light, 32 + light * 0.5]);
  }
  buffer.specks(40, [22, 30, 24], rng);
  return buffer;
}

/** A storm drain's bars: dark slots across a cast-iron frame. */
function grate(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 16);
  buffer.fill([70, 70, 70], 10, rng);
  for (let x = 1; x < 16; x += 3) buffer.rect(x, 2, 2, 12, [20, 20, 22]);
  return buffer;
}

/** A manhole cover seen from above: a rim, a raised grid and a pair of lifting holes. */
function manhole(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill([66, 66, 66], 10, rng);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const r = Math.hypot(x - 15.5, y - 15.5);
      if (r > 13.5 && r < 15.5) buffer.px(x, y, [48, 48, 48]);
      else if (r < 12 && (x % 4 === 0 || y % 4 === 0)) buffer.px(x, y, [84, 84, 82]);
    }
  }
  buffer.rect(9, 15, 2, 2, [24, 24, 24]);
  buffer.rect(21, 15, 2, 2, [24, 24, 24]);
  return buffer;
}

/**
 * A vending machine's lit front: rows of drinks in muted colours, no labels. It's drawn on a
 * black material, so only its glow shows, tinted by these colours.
 */
function vendingFront(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 64);
  buffer.fill([200, 206, 200], 6, rng);
  const cans: Rgb[] = [[150, 70, 72], [80, 110, 140], [190, 180, 150], [100, 130, 100], [150, 120, 70]];
  for (let row = 0; row < 6; row++) {
    const y = 6 + row * 9;
    buffer.rect(1, y - 1, 30, 1, [120, 124, 120]);
    for (let x = 3; x < 30; x += 5) {
      const can = cans[randomInt(rng, cans.length)] ?? cans[0] ?? [0, 0, 0];
      buffer.rect(x, y, 3, 6, shade(can, (rng() - 0.5) * 16));
    }
  }
  return buffer;
}

/** A soft blue desktop with a few plain squares, and nothing on it that reads (DESIGN §2). */
function desktop(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  for (let y = 0; y < 32; y++) {
    buffer.rect(0, y, 32, 1, [70 + y, 104 + y * 1.5, 170 + y], 6, rng);
  }
  for (let i = 0; i < 4; i++) buffer.rect(3, 26 - i * 6, 4, 4, [200, 210, 225]);
  buffer.rect(0, 0, 32, 3, [150, 156, 170]);
  return buffer;
}

/** A TV left on a dead channel: speckled blue-grey. */
function tvGlow(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 16);
  buffer.fill([120, 140, 190], 70, rng);
  return buffer;
}

/** A keyboard from above: rows of keys on a beige case. */
function keys(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 16);
  buffer.fill([140, 134, 118], 4, rng);
  for (let row = 0; row < 5; row++) {
    for (let x = 1; x < 31; x += 2) buffer.px(x, 2 + row * 3, [104, 100, 90]);
  }
  buffer.rect(8, 2, 14, 1, [104, 100, 90]);
  return buffer;
}

/** A framed generic landscape: dusk sky, far hills, a lake and a dark shore. */
function landscape(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  for (let y = 0; y < 32; y++) {
    const sky: Rgb = [150 - y, 140 - y * 0.6, 120];
    const lake: Rgb = [70, 86, 96];
    buffer.rect(0, y, 32, 1, y > 12 ? sky : lake, 6, rng);
  }
  for (let x = 0; x < 32; x++) {
    const hill = Math.floor(16 + 4 * Math.sin(x * 0.35) + 2 * Math.sin(x * 0.9 + 1));
    buffer.rect(x, 12, 1, hill - 12, [74, 84, 72], 8, rng);
    buffer.rect(x, 0, 1, 3 + (x % 5 === 0 ? 1 : 0), [44, 50, 40]);
  }
  return buffer;
}

/** Red and white bands at 45°, for a road barrier's boards. */
function stripes(): PixelBuffer {
  const buffer = new PixelBuffer(32, 16);
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 32; x++) buffer.px(x, y, (x + y) % 16 < 8 ? [184, 182, 174] : [138, 42, 36]);
  }
  return buffer;
}

/** Horizontal slats with dark gaps, for an air-conditioner's or a vent's front. */
function grille(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 16);
  buffer.fill([120, 120, 116], 8, rng);
  for (let y = 1; y < 16; y += 3) buffer.rect(0, y, 16, 1, [40, 40, 40]);
  return buffer;
}

/** Soft vertical folds in cloth. Tinted per material. */
function folds(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 16);
  for (let x = 0; x < 16; x++) {
    const light = 200 + 40 * Math.sin((x / 16) * Math.PI * 4);
    buffer.rect(x, 0, 1, 16, [light, light, light], 6, rng);
  }
  return buffer;
}

/** A basketball backboard: off-white with a dark square over the rim. */
function backboard(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 16);
  buffer.fill([176, 174, 166], 6, rng);
  for (const [x, y, w, h] of [[11, 3, 10, 1], [11, 10, 10, 1], [11, 3, 1, 8], [20, 3, 1, 8]] as const) {
    buffer.rect(x, y, w, h, [96, 40, 36]);
  }
  return buffer;
}

/** A canopy's fascia: pale panels with one faded red band along the middle. */
function fascia(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 16);
  buffer.fill([176, 174, 166], 6, rng);
  buffer.rect(0, 6, 16, 4, [138, 42, 36], 6, rng);
  return buffer;
}

const RECIPES = {
  timetable: { seed: 0x2401, draw: timetable },
  hedge: { seed: 0x2402, draw: hedge },
  grate: { seed: 0x2403, draw: grate },
  manhole: { seed: 0x2404, draw: manhole },
  vendingFront: { seed: 0x2405, draw: vendingFront },
  desktop: { seed: 0x2406, draw: desktop },
  tvGlow: { seed: 0x2407, draw: tvGlow },
  keys: { seed: 0x2408, draw: keys },
  landscape: { seed: 0x2409, draw: landscape },
  stripes: { seed: 0, draw: stripes },
  grille: { seed: 0x240b, draw: grille },
  folds: { seed: 0x240c, draw: folds },
  backboard: { seed: 0x240d, draw: backboard },
  fascia: { seed: 0x240e, draw: fascia },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type PropTextureName = keyof typeof RECIPES;
export const PROP_TEXTURES = Object.keys(RECIPES) as PropTextureName[];

export function drawPropTexture(name: PropTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
