import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, type Rgb } from '../textures/pixel-buffer';

/**
 * The gas station's price sign (step 4.2), and the digits it's written in. Drawn pixel by pixel
 * like the town's own textures (DESIGN §7). It's lit from behind, so its black base keeps only
 * the glow. No letters: the sign is numbers only (DESIGN §14).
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

const RECIPES = {
  priceSign: { seed: 0x4201, draw: priceSign },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type GasTextureName = keyof typeof RECIPES;
export const GAS_TEXTURES = Object.keys(RECIPES) as GasTextureName[];

export function drawGasTexture(name: GasTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
