import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';
import type { BulbColour } from './scatter';

/** The holiday's own small textures (DESIGN §18), drawn pixel by pixel like the town's. */

/** A cell of the dressing atlas: left, bottom, width and height in pixels. */
export type Cell = readonly [left: number, bottom: number, width: number, height: number];

export const DRESSING_SIZE = 64;
/** Everything that doesn't glow is one texture, so each area draws it all in one go. */
export const DRESSING = {
  /** Solid pine, for anything with thickness. */
  needles: [0, 0, 32, 16],
  /** A ragged ring, behind a wreath's thick one, so its outline isn't an octagon. */
  ring: [0, 16, 32, 32],
  snowflake: [32, 16, 16, 16],
  bow: [48, 16, 8, 8],
  wire: [56, 16, 4, 4],
  deadBulb: [60, 16, 4, 4],
  /** A card's picture, and its plain back. */
  card: [32, 0, 12, 16],
  cardBack: [44, 0, 4, 16],
} as const satisfies Record<string, Cell>;

const PINE: Rgb = [36, 52, 36];
/** A muted red, well under the neon's. */
const BOW: Rgb = [90, 30, 32];
/** Old card, a little yellowed. */
const CARD: Rgb = [156, 148, 126];
/** Seen against the lit room behind it, so it's darker than paper. */
const PAPER: Rgb = [92, 96, 98];

function needles(buffer: PixelBuffer, [left, bottom, width, height]: Cell, color: Rgb, rng: Rng): void {
  buffer.rect(left, bottom, width, height, color, 18, rng);
  // Short slanting strokes, light and dark, read as sprigs at this size.
  for (let i = 0; i < (width * height) / 10; i++) {
    const x = left + randomInt(rng, width - 2);
    const y = bottom + randomInt(rng, height - 2);
    const tone = shade(color, rng() < 0.55 ? -16 : 20);
    buffer.px(x, y, tone);
    buffer.px(x + 1, y + 1, tone);
  }
}

function ring(buffer: PixelBuffer, [left, bottom, width]: Cell, rng: Rng): void {
  const middle = (width - 1) / 2;
  for (let y = 0; y < width; y++) {
    for (let x = 0; x < width; x++) {
      const r = Math.hypot(x - middle, y - middle);
      if (r > 14.8 - rng() * 3.4 || r < 7 + rng() * 2) continue;
      buffer.px(left + x, bottom + y, shade(PINE, (rng() - 0.6) * 26));
    }
  }
}

function snowflake(buffer: PixelBuffer, [left, bottom]: Cell): void {
  const dot = (x: number, y: number) => buffer.px(left + 8 + x, bottom + 8 + y, PAPER);
  for (let i = -6; i <= 6; i++) {
    dot(i, 0);
    dot(0, i);
    if (Math.abs(i) <= 5) {
      dot(i, i);
      dot(i, -i);
    }
  }
  for (const s of [-4, 4]) for (const k of [-1, 1]) {
    dot(s, k);
    dot(k, s);
  }
}

/** One small tree and a border, with no words (DESIGN §18). */
function card(buffer: PixelBuffer, [left, bottom, width, height]: Cell, rng: Rng): void {
  buffer.rect(left, bottom, width, height, BOW, 6, rng);
  buffer.rect(left + 1, bottom + 1, width - 2, height - 2, CARD, 5, rng);
  // Half its width at each row, from its foot to its tip.
  [4, 3, 3, 2, 3, 2, 2, 1, 1].forEach((half, row) => {
    for (let x = -half; x < half; x++) buffer.px(left + 6 + x, bottom + 4 + row, shade(PINE, 8));
  });
  buffer.px(left + 5, bottom + 3, [66, 52, 40]);
  buffer.px(left + 6, bottom + 3, [66, 52, 40]);
}

export function drawDressing(): PixelBuffer {
  const buffer = new PixelBuffer(DRESSING_SIZE, DRESSING_SIZE);
  const rng = mulberry32(0x6100);
  needles(buffer, DRESSING.needles, PINE, rng);
  ring(buffer, DRESSING.ring, rng);
  snowflake(buffer, DRESSING.snowflake);
  const plain = ([left, bottom, width, height]: Cell, color: Rgb, noise: number) => buffer.rect(left, bottom, width, height, color, noise, rng);
  plain(DRESSING.bow, BOW, 16);
  plain(DRESSING.wire, [26, 32, 26], 4);
  plain(DRESSING.deadBulb, [70, 68, 62], 6);
  card(buffer, DRESSING.card, rng);
  plain(DRESSING.cardBack, CARD, 5);
  return buffer;
}

/**
 * DESIGN §4.2's light colours, in the order they sit in the bulbs' texture. The coloured ones
 * are a little faded, as DESIGN §18 asks.
 */
const BULB_COLOURS: Record<BulbColour, Rgb> = {
  warm: [255, 200, 144],
  red: [255, 74, 100],
  blue: [143, 176, 255],
  amber: [255, 184, 51],
  green: [185, 240, 200],
};
const FADED = 0.86;
const BULB_ORDER = Object.keys(BULB_COLOURS) as BulbColour[];

/** Brightness up a bulb's glass, from its tip to its cap: all one brightness would look flat. */
const GLASS_SHADES = [1, 1, 0.82, 0.6] as const;

/** A column for each colour, darkening upward. */
export function drawBulbs(): PixelBuffer {
  const buffer = new PixelBuffer(BULB_ORDER.length, GLASS_SHADES.length);
  BULB_ORDER.forEach((name, x) => {
    const [r, g, b] = BULB_COLOURS[name];
    GLASS_SHADES.forEach((shade, y) => {
      const k = shade * (name === 'warm' ? 1 : FADED);
      buffer.px(x, y, [r * k, g * k, b * k]);
    });
  });
  return buffer;
}

/** The bulbs' texture, in pixels, and this colour's column of it. */
export const BULBS_SIZE = [BULB_ORDER.length, GLASS_SHADES.length] as const;
export const bulbCell = (colour: BulbColour): Cell => [BULB_ORDER.indexOf(colour), 0, 1, GLASS_SHADES.length];

/**
 * A lit room with a small tree against the window. Half-transparent pixels are glass and solid
 * ones the frame, as in the town's own window texture (textures/buildings.ts).
 */
export function drawTreeWindow(): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  const rng = mulberry32(0x6101);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const isEdge = x < 2 || x > 29 || y < 2 || y > 29;
      const isBar = x === 15 || x === 16 || y === 20;
      // Three tiers of a tree, 20 pixels tall, each ragged at its foot.
      const up = (y - 3) / 19;
      const tier = up < 0.38 ? up / 0.38 : up < 0.7 ? (up - 0.38) / 0.32 : (up - 0.7) / 0.3;
      const widest = up < 0.38 ? 9.5 : up < 0.7 ? 7 : 4.5;
      const inTree = up >= 0 && up <= 1 && Math.abs(x - 15.5) < widest * (1 - tier * 0.72) - rng() * 1.2;
      if (isEdge || isBar) buffer.px(x, y, [66, 64, 60]);
      else if (inTree) buffer.px(x, y, shade([34, 52, 42], (rng() - 0.5) * 16), 128);
      else {
        // Curtains drawn back at the sides, the room's far wall between them.
        const isCurtain = x < 6 || x > 25;
        const tone = isCurtain ? 118 + (x % 2) * 26 : 172 + (rng() - 0.5) * 10;
        buffer.px(x, y, [tone, tone, tone], 128);
      }
    }
  }
  return buffer;
}
