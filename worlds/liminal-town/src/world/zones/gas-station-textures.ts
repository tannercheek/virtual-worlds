import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only the gas station uses (step 4.2): the store's lit window and the price sign.
 * Drawn pixel by pixel like the town's own (DESIGN §7). Both are lit from behind, so the
 * town's black base keeps only their glow. No letters: the sign is numbers only (DESIGN §14).
 */

/** A 3 × 5 pixel digit, top row first. `#` is a lit pixel. */
export const DIGITS: Record<string, readonly string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'],
  '1': ['.#.', '##.', '.#.', '.#.', '###'],
  '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '###', '..#', '###'],
  '4': ['#.#', '#.#', '###', '..#', '..#'],
  '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'],
  '7': ['###', '..#', '.#.', '.#.', '.#.'],
  '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
  '.': ['.', '.', '.', '.', '#'],
};

/** Draws `text` at twice the size, its left edge at `x` and its bottom row at `y`. */
function number(buffer: PixelBuffer, text: string, x: number, y: number, colour: Rgb): void {
  let cursor = x;
  for (const character of text) {
    const rows = DIGITS[character] ?? [];
    const width = rows[0]?.length ?? 0;
    rows.forEach((row, i) => {
      for (let column = 0; column < width; column++) {
        if (row[column] === '#') buffer.rect(cursor + column * 2, y + (4 - i) * 2, 2, 2, colour);
      }
    });
    cursor += width * 2 + 1;
  }
}

/**
 * The price sign: a dark red band over three rows of prices on a pale panel, as on any
 * station's pole. 32 × 48 px for a 1.6 × 2.4 m face.
 */
function priceSign(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 48);
  buffer.fill([62, 64, 58], 4, rng);
  buffer.rect(0, 0, 32, 2, [120, 118, 108]);
  buffer.rect(0, 46, 32, 2, [120, 118, 108]);
  // A band at the top with a plain white bar: where a brand's name would go (DESIGN §9).
  buffer.rect(2, 36, 28, 10, [128, 40, 36], 6, rng);
  buffer.rect(6, 39, 20, 4, [196, 190, 170]);
  // Three prices, each with a lit panel behind it.
  const prices = ['3.19', '3.39', '3.59'];
  prices.forEach((price, row) => {
    const y = 24 - row * 11;
    buffer.rect(2, y, 28, 11, [170, 166, 148], 6, rng);
    number(buffer, price, 4, y, [60, 36, 30]);
  });
  return buffer;
}

/**
 * The store seen through its big window, lit by tubes: a pale back wall, two shelves of
 * coloured boxes, a counter and a cold cabinet along the wall. 64 × 32 px.
 */
function storeWindow(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 32);
  buffer.fill([176, 180, 166], 6, rng);
  // The ceiling's shadow, and a darker floor with tiles.
  buffer.rect(0, 28, 64, 4, [120, 126, 116]);
  buffer.rect(0, 0, 64, 7, [110, 112, 104], 6, rng);
  for (let x = 0; x < 64; x += 8) buffer.rect(x, 0, 1, 7, [88, 90, 84]);
  // Two shelves of goods in faded colours.
  const goods: readonly Rgb[] = [[150, 64, 52], [62, 92, 130], [186, 160, 76], [70, 118, 84], [168, 168, 156]];
  for (const shelf of [13, 20]) {
    buffer.rect(2, shelf, 40, 1, [84, 84, 80]);
    for (let x = 3; x < 41; x += 3) {
      const height = 3 + randomInt(rng, 4);
      buffer.rect(x, shelf + 1, 2, height, shade(goods[randomInt(rng, goods.length)] ?? goods[0] ?? [150, 64, 52], 0));
    }
  }
  // A cold cabinet with a glowing door, and the counter in front of the shelves.
  buffer.rect(46, 7, 15, 19, [70, 76, 78]);
  buffer.rect(48, 9, 11, 15, [188, 200, 196], 6, rng);
  for (let y = 12; y < 24; y += 4) buffer.rect(48, y, 11, 1, [96, 100, 100]);
  buffer.rect(0, 7, 44, 6, [124, 92, 62]);
  buffer.rect(0, 12, 44, 1, [160, 130, 96]);
  // The window's own frame: a dark rim on every side, kept clear of the glow.
  buffer.rect(0, 0, 64, 1, [44, 46, 44]);
  buffer.rect(0, 31, 64, 1, [44, 46, 44]);
  return buffer;
}

const RECIPES = {
  priceSign: { seed: 0x4201, draw: priceSign },
  storeWindow: { seed: 0x4202, draw: storeWindow },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type GasTextureName = keyof typeof RECIPES;
export const GAS_TEXTURES = Object.keys(RECIPES) as GasTextureName[];

export function drawGasTexture(name: GasTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
