import { mulberry32, type Rng } from '../../engine/clock';
import { PixelBuffer, randomInt, shade, type Rgb } from '../textures/pixel-buffer';

/**
 * Textures only step 4.1's downtown uses: the laundromat's machines, floor, walls and notice
 * board, and the hall's windows. Drawn pixel by pixel like the town's own (DESIGN §7), no
 * words, every texel between about 12 % and 75 % bright. Each has its own seed.
 */

/** Enamelled white, kept under DESIGN §4.1's 75 %. */
const ENAMEL: Rgb = [178, 178, 170];
const CHROME: Rgb = [140, 142, 140];

/** A front-loading washer's face: a control strip with a coin slide, and a round glass door. */
function washerFront(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill(ENAMEL, 6, rng);
  // Row 0 is the bottom: the control strip is at the top.
  buffer.rect(0, 26, 32, 6, [112, 116, 114], 4, rng);
  buffer.rect(4, 28, 8, 2, [54, 56, 58]);
  buffer.rect(20, 28, 3, 2, [150, 120, 70]);
  buffer.rect(25, 28, 3, 2, [80, 82, 84]);
  buffer.circle(16, 13, 10, CHROME);
  buffer.circle(16, 13, 8, [52, 62, 68]);
  buffer.circle(16, 13, 5, [74, 88, 94]);
  // A glint and some suds behind the glass.
  buffer.rect(11, 16, 2, 2, [120, 134, 138]);
  for (let i = 0; i < 6; i++) buffer.px(12 + randomInt(rng, 8), 8 + randomInt(rng, 4), [140, 146, 144]);
  buffer.rect(0, 0, 32, 2, [96, 96, 92]);
  return buffer;
}

/** A dryer's face: a bigger, darker door with a chrome rim, and a coin slot above it. */
function dryerFront(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill(ENAMEL, 6, rng);
  buffer.rect(0, 27, 32, 5, [104, 106, 104], 4, rng);
  buffer.rect(13, 29, 6, 1, [40, 40, 42]);
  buffer.circle(16, 14, 11, CHROME);
  buffer.circle(16, 14, 9, [36, 38, 40]);
  // Clothes heaped in the drum.
  for (let i = 0; i < 18; i++) {
    const colour = shade([88, 74, 70], rng() * 30 - 10);
    buffer.px(10 + randomInt(rng, 12), 6 + randomInt(rng, 5), colour);
  }
  buffer.rect(9, 18, 2, 2, [90, 94, 96]);
  // The seam between the two machines in a stack.
  buffer.rect(0, 0, 32, 1, [80, 80, 78]);
  return buffer;
}

/** Vinyl floor tiles, cream and grey in a checker, scuffed. One texture is 0.6 m. */
function laundryFloor(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const pale = (Math.floor(x / 16) + Math.floor(y / 16)) % 2 === 0;
      buffer.px(x, y, shade(pale ? [164, 160, 146] : [116, 118, 112], (rng() - 0.5) * 12));
    }
  }
  buffer.specks(30, [88, 86, 80], rng);
  buffer.joints([96, 96, 90]);
  buffer.rect(0, 16, 32, 1, [96, 96, 90]);
  buffer.rect(16, 0, 1, 32, [96, 96, 90]);
  return buffer;
}

/**
 * Painted block wall: pale green-white blocks above a darker band at the bottom, so the room
 * reads as fluorescent and institutional. 64 px covers 2 m across and 3.2 m up.
 */
function laundryWall(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(64, 64);
  buffer.fill([170, 180, 164], 6, rng);
  for (let row = 0; row < 64; row += 5) {
    buffer.rect(0, row, 64, 1, [140, 148, 136]);
    const offset = (row / 5) % 2 === 0 ? 0 : 8;
    for (let x = offset; x < 64; x += 16) buffer.rect(x, row, 1, 5, [140, 148, 136]);
  }
  // A scuffed band where the chairs and carts knock it, then a dark skirting.
  buffer.rect(0, 0, 64, 2, [62, 66, 62]);
  buffer.rect(0, 2, 64, 13, [118, 132, 122], 6, rng);
  buffer.rect(0, 15, 64, 1, [84, 94, 88]);
  for (let i = 0; i < 30; i++) buffer.px(randomInt(rng, 64), 2 + randomInt(rng, 14), [96, 104, 98]);
  return buffer;
}

/** A cork notice board with pinned cards, their writing only squiggles (DESIGN §9). */
function noticeBoard(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill([118, 90, 60], 14, rng);
  buffer.rect(0, 0, 32, 2, [70, 56, 42]);
  buffer.rect(0, 30, 32, 2, [70, 56, 42]);
  buffer.rect(0, 0, 2, 32, [70, 56, 42]);
  buffer.rect(30, 0, 2, 32, [70, 56, 42]);
  const cards: readonly [number, number, number, number][] = [[4, 18, 10, 9], [16, 20, 11, 7], [5, 5, 8, 10], [16, 6, 12, 9]];
  for (const [x, y, w, h] of cards) {
    buffer.rect(x, y, w, h, rng() < 0.5 ? [186, 182, 168] : [176, 170, 128], 6, rng);
    for (let line = y + h - 3; line > y; line -= 2) {
      for (let dx = 1; dx < w - 1; dx++) if (rng() < 0.7) buffer.px(x + dx, line, [70, 70, 74]);
    }
    buffer.px(x + Math.floor(w / 2), y + h - 1, [150, 40, 36]);
  }
  return buffer;
}

/** A wall machine selling small boxes of soap: three shelves behind glass, knobs underneath. */
function soapMachine(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(32, 32);
  buffer.fill([112, 116, 114], 6, rng);
  buffer.rect(3, 9, 26, 21, [44, 46, 48]);
  // Faded boxes, in the parked cars' colours (DESIGN §4.3). Two slots are sold out.
  const boxes: readonly Rgb[] = [[122, 52, 56], [62, 74, 86], [106, 102, 80], [90, 106, 92]];
  for (let row = 0; row < 3; row++) {
    for (let column = 0; column < 5; column++) {
      if ((row === 0 && column === 3) || (row === 2 && column === 1)) continue;
      const [x, y] = [4 + column * 5, 10 + row * 7];
      buffer.rect(x, y, 4, 5, boxes[(column + row) % boxes.length] ?? ENAMEL, 8, rng);
      buffer.rect(x + 1, y + 2, 2, 1, [160, 156, 140]);
    }
    buffer.rect(3, 9 + row * 7, 26, 1, CHROME);
  }
  for (let column = 0; column < 5; column++) buffer.rect(5 + column * 5, 5, 2, 2, [150, 150, 146]);
  buffer.rect(6, 1, 20, 2, [40, 40, 42]);
  return buffer;
}

/** The change machine's face: a slot for notes, a small panel of squiggles and a coin cup. */
function changeMachine(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 32);
  buffer.fill([98, 102, 104], 6, rng);
  buffer.rect(2, 21, 12, 8, [150, 146, 126], 6, rng);
  for (const y of [23, 25, 27]) for (let x = 3; x < 13; x++) if (rng() < 0.7) buffer.px(x, y, [70, 70, 74]);
  buffer.rect(4, 16, 8, 2, [40, 40, 42]);
  buffer.rect(12, 13, 2, 2, [150, 120, 70]);
  buffer.rect(5, 6, 6, 5, [40, 42, 44]);
  buffer.rect(5, 5, 6, 1, CHROME);
  return buffer;
}

/**
 * A tall hall window: small square panes of dark, slightly tinted glass in lead, under a
 * pointed head. Plain glass, no pictures or symbols. 16 × 48 px for a 1 × 3 m window.
 */
function hallWindow(rng: Rng): PixelBuffer {
  const buffer = new PixelBuffer(16, 48);
  buffer.fill([60, 58, 54], 4, rng);
  for (let y = 2; y < 46; y++) {
    // The head narrows to a point over its top quarter.
    const inset = y > 36 ? Math.ceil((y - 36) * 0.65) : 0;
    for (let x = 2 + inset; x < 14 - inset; x++) {
      const lead = (x - 2) % 4 === 0 || (y - 2) % 5 === 0;
      const tint: Rgb = (x + y) % 3 === 0 ? [74, 70, 58] : [56, 62, 66];
      buffer.px(x, y, lead ? [34, 34, 34] : shade(tint, (rng() - 0.5) * 10));
    }
  }
  return buffer;
}

const RECIPES = {
  washerFront: { seed: 0x4101, draw: washerFront },
  dryerFront: { seed: 0x4102, draw: dryerFront },
  laundryFloor: { seed: 0x4103, draw: laundryFloor },
  laundryWall: { seed: 0x4104, draw: laundryWall },
  noticeBoard: { seed: 0x4105, draw: noticeBoard },
  hallWindow: { seed: 0x4106, draw: hallWindow },
  soapMachine: { seed: 0x4107, draw: soapMachine },
  changeMachine: { seed: 0x4108, draw: changeMachine },
} satisfies Record<string, { seed: number; draw: (rng: Rng) => PixelBuffer }>;

export type DowntownTextureName = keyof typeof RECIPES;
export const DOWNTOWN_TEXTURES = Object.keys(RECIPES) as DowntownTextureName[];

export function drawDowntownTexture(name: DowntownTextureName): PixelBuffer {
  const { seed, draw } = RECIPES[name];
  return draw(mulberry32(seed));
}
