import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * The decals' pictures (step 2.5, DESIGN §8's surface detail), drawn pixel by pixel like the
 * town's own textures (DESIGN §7). Each is an atlas: a grid of variants, every cell with a
 * clear one-pixel border so a neighbour can never bleed in. Colours come from DESIGN §4.3.
 */

/** How each atlas is cut into variants. */
export const DECAL_ATLAS = {
  crack: { width: 64, height: 64, columns: 2, rows: 2 },
  oil: { width: 64, height: 64, columns: 2, rows: 2 },
  puddle: { width: 64, height: 64, columns: 2, rows: 2 },
  leaves: { width: 32, height: 32, columns: 2, rows: 2 },
  litter: { width: 32, height: 32, columns: 2, rows: 2 },
  weeds: { width: 32, height: 16, columns: 2, rows: 1 },
  poster: { width: 64, height: 32, columns: 4, rows: 1 },
  stain: { width: 32, height: 64, columns: 2, rows: 1 },
} as const;

export type DecalTextureName = keyof typeof DECAL_ATLAS;

/** One variant's drawable area: its bottom-left pixel and size, inside the clear border. */
interface Cell {
  left: number;
  bottom: number;
  width: number;
  height: number;
  variant: number;
}

/** The ordered-dither thresholds the post pass uses too, so see-through edges read as PSX. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

/** Whether a pixel at this place shows, for a coverage from 0 to 1. */
function dithered(x: number, y: number, coverage: number): boolean {
  return coverage > ((BAYER[(y % 4) * 4 + (x % 4)] ?? 0) + 0.5) / 16;
}

/** Draws every variant of an atlas, each into its own cell. */
function atlas(name: DecalTextureName, draw: (buffer: PixelBuffer, cell: Cell, rng: Rng) => void) {
  return (rng: Rng): PixelBuffer => {
    const { width, height, columns, rows } = DECAL_ATLAS[name];
    const buffer = new PixelBuffer(width, height);
    const [cellWidth, cellHeight] = [width / columns, height / rows];
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const cell = {
          left: column * cellWidth + 1,
          bottom: row * cellHeight + 1,
          width: cellWidth - 2,
          height: cellHeight - 2,
          variant: row * columns + column,
        };
        // Drawing outside the cell wraps or spills into a neighbour, so it's clipped here.
        draw(clipped(buffer, cell), cell, rng);
      }
    }
    return buffer;
  };
}

/** A view of `buffer` that ignores pixels outside `cell`. */
function clipped(buffer: PixelBuffer, cell: Cell): PixelBuffer {
  const view = Object.create(buffer) as PixelBuffer;
  view.px = (x, y, color, alpha) => {
    const ok = x >= cell.left && x < cell.left + cell.width && y >= cell.bottom && y < cell.bottom + cell.height;
    if (ok) buffer.px(x, y, color, alpha);
  };
  return view;
}

/**
 * Pale hairline cracks that wander across the cell and branch once or twice. The material
 * tints them: asphalt cracks `#222223`, concrete ones a darker joint grey.
 */
const crack = atlas('crack', (buffer, { left, bottom, width, height }, rng) => {
  const walk = (startX: number, startY: number, steps: number, heading: number) => {
    let [x, y, angle] = [startX, startY, heading];
    for (let i = 0; i < steps; i++) {
      buffer.px(Math.round(x), Math.round(y), shade([226, 226, 226], (rng() - 0.5) * 24));
      // Now and then the crack is two pixels wide.
      if (rng() < 0.15) buffer.px(Math.round(x), Math.round(y) + 1, [206, 206, 206]);
      angle += (rng() - 0.5) * 0.9;
      // Pulled back toward its heading, so it crosses the cell rather than curling up.
      angle += (heading - angle) * 0.15;
      x += Math.cos(angle);
      y += Math.sin(angle);
    }
  };
  const y0 = bottom + height * (0.35 + rng() * 0.3);
  walk(left, y0, width + 4, (rng() - 0.5) * 0.5);
  for (let branch = 0; branch < 2; branch++) {
    const from = left + width * (0.25 + rng() * 0.5);
    walk(from, y0 + (rng() - 0.5) * 3, 5 + randomInt(rng, 8), rng() < 0.5 ? 1.0 : -1.0);
  }
});

/** A soft-edged blob: several overlapping circles, from 0 outside to about 1 in the middle. */
function blob(cell: Cell, rng: Rng, lumps: number, size = 1): (x: number, y: number) => number {
  const cx = cell.left + cell.width / 2;
  const cy = cell.bottom + cell.height / 2;
  const parts = Array.from({ length: lumps }, () => ({
    x: cx + (rng() - 0.5) * cell.width * 0.35 * size,
    y: cy + (rng() - 0.5) * cell.height * 0.35 * size,
    r: cell.width * (0.14 + rng() * 0.12) * size,
  }));
  return (x, y) => {
    let depth = 0;
    for (const part of parts) {
      const d = Math.hypot(x - part.x, y - part.y) / part.r;
      depth = Math.max(depth, 1 - d * d);
    }
    return Math.max(0, depth);
  };
}

/** A dark oil stain: solid in the middle, dithered at the edges where it thins out. */
const oil = atlas('oil', (buffer, cell, rng) => {
  const depth = blob(cell, rng, 3 + randomInt(rng, 3));
  for (let y = cell.bottom; y < cell.bottom + cell.height; y++) {
    for (let x = cell.left; x < cell.left + cell.width; x++) {
      const d = depth(x, y);
      if (dithered(x, y, Math.min(1, d * 2.2))) buffer.px(x, y, shade([31, 31, 33], (rng() - 0.5) * 8 + d * -4));
    }
  }
});

/**
 * Standing water. Alpha is how deep it is, in eight steps, so the wetter the street the further
 * out each puddle shows (the material's alpha test follows "Wet streets").
 */
const puddle = atlas('puddle', (buffer, cell, rng) => {
  // Bigger than an oil stain's: at full wetness a puddle fills most of its decal.
  const depth = blob(cell, rng, 4 + randomInt(rng, 3), 1.55);
  for (let y = cell.bottom; y < cell.bottom + cell.height; y++) {
    for (let x = cell.left; x < cell.left + cell.width; x++) {
      const d = Math.min(1, depth(x, y) * 1.4 + (rng() - 0.5) * 0.08);
      if (d <= 0.04) continue;
      const step = Math.ceil(d * 8) / 8;
      buffer.px(x, y, shade([44, 44, 48], (rng() - 0.5) * 6), Math.round(step * 255));
    }
  }
});

/** Leaf colours near DESIGN §4.3's: olive, brown brick, a faded red, dirt. */
const LEAF: readonly Rgb[] = [[138, 130, 96], [122, 116, 88], [104, 80, 62], [112, 66, 56], [128, 110, 74], [106, 94, 66]];

/** A drift of fallen leaves, thicker along one edge, as against a kerb or a wall. */
const leaves = atlas('leaves', (buffer, cell, rng) => {
  // Dense enough to read as a drift from across the street, not as single specks.
  const count = 48 + randomInt(rng, 14);
  for (let i = 0; i < count; i++) {
    // Squared, so most leaves pile toward the bottom edge (the kerb side when laid out).
    const y = cell.bottom + Math.floor(rng() * rng() * cell.height);
    const x = cell.left + randomInt(rng, cell.width);
    const color = shade(LEAF[randomInt(rng, LEAF.length)] ?? [96, 84, 60], (rng() - 0.5) * 14);
    buffer.px(x, y, color);
    if (rng() < 0.7) buffer.px(x + (rng() < 0.5 ? 1 : -1), y, shade(color, -8));
    if (rng() < 0.35) buffer.px(x, y + 1, shade(color, 6));
  }
});

/** Paper and plastic, faded: never brighter than DESIGN §4.1's 75%. */
const PAPER: Rgb = [168, 164, 154];
const CUP: Rgb = [146, 138, 120];

/** Four kinds of rubbish: a screwed-up sheet, a flattened cup, a wrapper, and scraps. */
const litter = atlas('litter', (buffer, { left, bottom, width, height, variant }, rng) => {
  const cx = left + Math.floor(width / 2);
  const cy = bottom + Math.floor(height / 2);
  if (variant === 0) {
    for (let y = -2; y <= 2; y++) {
      for (let x = -2; x <= 3; x++) {
        if (Math.abs(x) + Math.abs(y) < 4 && rng() < 0.85) buffer.px(cx + x, cy + y, shade(PAPER, (rng() - 0.5) * 30));
      }
    }
  } else if (variant === 1) {
    buffer.rect(cx - 3, cy - 1, 6, 3, CUP, 10, rng);
    buffer.rect(cx - 3, cy, 6, 1, [122, 52, 56]);
    buffer.rect(cx + 3, cy - 1, 1, 3, shade(CUP, -20));
  } else if (variant === 2) {
    buffer.rect(cx - 2, cy - 1, 4, 2, [62, 74, 86], 10, rng);
    buffer.px(cx + 2, cy, [140, 138, 130]);
  } else {
    for (let i = 0; i < 6; i++) {
      const x = left + 1 + randomInt(rng, width - 2);
      const y = bottom + 1 + randomInt(rng, height - 2);
      buffer.rect(x, y, 1 + randomInt(rng, 2), 1, shade(PAPER, (rng() - 0.5) * 36));
    }
  }
});

/** Weed blades from DESIGN §4.3's grass colours, a few gone dry and pale at the tips. */
const BLADE: readonly Rgb[] = [[44, 56, 36], [66, 80, 48], [54, 62, 40]];
const DRY: Rgb = [100, 94, 72];

/** A tuft of weeds, seen side on: blades from the bottom edge, leaning a little. */
const weeds = atlas('weeds', (buffer, { left, bottom, width, height }, rng) => {
  const blades = 9 + randomInt(rng, 5);
  for (let i = 0; i < blades; i++) {
    let x = left + 1 + rng() * (width - 2);
    const lean = (rng() - 0.5) * 0.6;
    const tall = Math.floor(height * (0.35 + rng() * 0.65));
    const color = BLADE[randomInt(rng, BLADE.length)] ?? [44, 56, 36];
    const dry = rng() < 0.25;
    for (let y = 0; y < tall; y++) {
      buffer.px(Math.round(x), bottom + y, dry && y > tall - 3 ? DRY : shade(color, (rng() - 0.5) * 10));
      x += lean;
    }
  }
});

/** Faded paper and a few of DESIGN §4.3's paints for the printed blocks. */
const POSTER_PAPER: readonly Rgb[] = [[168, 164, 154], [146, 138, 120], [150, 146, 128], [150, 148, 140]];
const POSTER_INK: readonly Rgb[] = [[122, 52, 56], [62, 74, 86], [90, 106, 92], [60, 56, 54]];

/**
 * Faded posters: a block of colour, rows of squiggles in place of words (DESIGN §9), and a torn
 * corner or a missing strip. No letters, names or pictures that read.
 */
const poster = atlas('poster', (buffer, { left, bottom, width, height, variant }, rng) => {
  const paper = POSTER_PAPER[variant % POSTER_PAPER.length] ?? [168, 164, 154];
  const ink = POSTER_INK[(variant + 1) % POSTER_INK.length] ?? [60, 56, 54];
  buffer.rect(left, bottom, width, height, paper, 12, rng);
  const top = bottom + height;
  if (variant % 2 === 0) {
    buffer.rect(left + 1, top - 12, width - 2, 10, ink, 10, rng);
    buffer.circle(left + width / 2, top - 7, 2, shade(paper, -10));
  } else {
    buffer.rect(left + 2, top - 6, width - 4, 3, ink, 8, rng);
    buffer.rect(left + 3, top - 16, width - 6, 8, shade(ink, 18), 10, rng);
  }
  for (let y = bottom + 3; y < top - 14; y += 3) {
    for (let x = left + 2; x < left + width - 2; x++) {
      if (rng() < 0.7) buffer.px(x, y + (rng() < 0.25 ? 1 : 0), shade(ink, -8));
    }
  }
  // Weather has had a go: a torn-off corner, and grime up from the bottom.
  const tear = 3 + randomInt(rng, 4);
  const rightSide = rng() < 0.5;
  for (let y = 0; y < tear; y++) {
    for (let x = 0; x < tear - y; x++) {
      const px = rightSide ? left + width - 1 - x : left + x;
      buffer.px(px, rightSide ? bottom + y : top - 1 - y, [0, 0, 0], 0);
    }
  }
  for (let x = left; x < left + width; x++) {
    const grime = randomInt(rng, 5);
    for (let y = 0; y < grime; y++) buffer.px(x, bottom + y, shade(paper, -30 - y * 4));
  }
});

/**
 * Water stains running down a wall from a ledge or a pipe: dark streaks that thin out lower
 * down. The dither stands in for see-through, as on the PS1.
 */
const stain = atlas('stain', (buffer, { left, bottom, width, height }, rng) => {
  const streaks = 3 + randomInt(rng, 3);
  for (let i = 0; i < streaks; i++) {
    const x0 = left + randomInt(rng, width);
    const reach = height * (0.4 + rng() * 0.6);
    const wide = 1 + randomInt(rng, 3);
    for (let y = 0; y < reach; y++) {
      const fade = 1 - y / reach;
      for (let dx = 0; dx < wide; dx++) {
        const x = x0 + dx;
        const py = bottom + height - 1 - y;
        if (dithered(x, py, 0.25 + fade * 0.55)) buffer.px(x, py, shade([34, 30, 28], (rng() - 0.5) * 8));
      }
    }
  }
});

const RECIPES = {
  crack: { seed: 0x2501, draw: crack },
  oil: { seed: 0x2502, draw: oil },
  puddle: { seed: 0x2503, draw: puddle },
  leaves: { seed: 0x2504, draw: leaves },
  litter: { seed: 0x2505, draw: litter },
  weeds: { seed: 0x2506, draw: weeds },
  poster: { seed: 0x2507, draw: poster },
  stain: { seed: 0x2508, draw: stain },
} satisfies Record<DecalTextureName, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export const DECAL_TEXTURES = Object.keys(RECIPES) as DecalTextureName[];

export function drawDecalTexture(name: DecalTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
